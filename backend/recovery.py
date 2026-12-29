"""Permit identities and recovery accounting, independent of the timetable."""
from .confirmation import eligible as confirmation_eligible
from calendar import monthrange
from datetime import date, datetime
from uuid import uuid4
from zoneinfo import ZoneInfo


def deadline(day):
    d = date.fromisoformat(day)
    year, month = d.year + (d.month + 1) // 12, (d.month + 1) % 12 + 1
    return date(year, month, min(d.day, monthrange(year, month)[1])).isoformat()


def migrate(state):
    ids = state.setdefault('permitIds', {})
    changed = False
    for day, teachers in state.get('permessi', {}).items():
        for teacher in teachers:
            if teacher not in ids.get(day, {}):
                ids.setdefault(day, {})[teacher] = uuid4().hex
                changed = True
    return changed


def ledger(state, exclude=None):
    permits = {}
    for day, teachers in state.get('permessi', {}).items():
        for teacher, hours in teachers.items():
            pid = state.get('permitIds', {}).get(day, {}).get(teacher)
            if pid:
                permits[pid] = dict(id=pid, teacher=teacher, date=day, deadline=deadline(day),
                                    hours=len(hours), recoveries=[])
    for teacher, entry in state.get('manualPermits', {}).items():
        permits[entry['id']] = dict(id=entry['id'], teacher=teacher, date=None, deadline=None,
                                   hours=entry['hours'], recoveries=[])
    for day, assignments in state['asg'].items():
        for key, a in assignments.items():
            if (day, key) == exclude or a.get('t') != 'RP':
                continue
            p = permits.get(a.get('permitId'))
            if p:
                p['recoveries'].append(dict(date=day, h=int(key.split('|')[1]), key=key))
    for p in permits.values():
        p['recoveries'].sort(key=lambda r: (r['date'], r['h'], r['key']))
        p['manualRecoveries'] = state.get('manualRecoveries', {}).get(p['id'], [])
        p['advances'] = [dict(date=r['date'], key=r['key'], h=int(r['key'].split('|')[1])) for r in state.get('permitAdvances', {}).get(p['id'], [])]
        p['recovered'] = len(p['recoveries']) + len(p['manualRecoveries']) + len(p['advances'])
        p['remaining'] = p['hours'] - p['recovered']
    return permits


def advances(state):
    used = {(r['date'], r['key']) for entries in state.get('permitAdvances', {}).values() for r in entries}
    return sorted((dict(date=day, key=key, h=int(key.split('|')[1]), teacher=a['v'])
                   for day, entries in state['asg'].items() for key, a in entries.items()
                   if a.get('manualAdvance') is True and (day, key) not in used),
                  key=lambda r: (r['date'], r['h'], r['key']))


def request_details(state, day):
    permits = ledger(state)
    result = {}
    for key, assignment in state['asg'].get(day, {}).items():
        p = permits.get(assignment.get('permitId'))
        if assignment.get('t') != 'RP' or not p or p['teacher'] != assignment['v']:
            continue
        result[key] = dict(date=p['date'], periods=state['permessi'][p['date']][p['teacher']]) if p['date'] else dict(date=None)
    return result


def usable(p, day):
    return p['date'] is None or day <= p['deadline']


def eligible(permits, teacher, day, include_expired=False):
    return sorted((p for p in permits.values() if p['teacher'] == teacher and p['remaining'] > 0
                   and (usable(p, day) or include_expired)), key=lambda p: (not usable(p, day), p['date'] is None, p['date'] or '', p['id']))


def summary(state, today=None):
    today = today or datetime.now(ZoneInfo('Europe/Rome')).date().isoformat()
    result, teachers = {}, {}
    for p in ledger(state).values():
        p['expired'] = bool(p['deadline'] and p['deadline'] < today and p['remaining'] > 0)
        if p['date'] is not None:
            result.setdefault(p['date'], {})[p['teacher']] = p
        t = teachers.setdefault(p['teacher'], dict(remaining=0, expired=0, eligible=0))
        t['remaining'] += p['remaining']
        t['expired'] += p['remaining'] if p['expired'] else 0
        t['eligible'] += p['remaining'] if usable(p, today) else 0
    return result, teachers


def validate(state):
    """Validate ledger integrity without reapplying today's timetable rules."""
    try:
        ids = state.get('permitIds', {})
        expected = {(d, t) for d, ts in state.get('permessi', {}).items() for t in ts}
        if not isinstance(ids, dict) or any(not isinstance(ts, dict) for ts in ids.values()):
            raise ValueError()
        actual = {(d, t) for d, ts in ids.items() for t in ts}
        values = [v for ts in ids.values() for v in ts.values()]
        manual = state.get('manualPermits', {})
        if not isinstance(manual, dict) or any(not isinstance(p, dict) or set(p) != {'id', 'hours'}
                or type(p['hours']) is not int or p['hours'] < 1 for p in manual.values()):
            raise ValueError()
        values += [p['id'] for p in manual.values()]
        if actual != expected or any(not isinstance(v, str) or not v or len(v) > 100 for v in values) or len(values) != len(set(values)):
            raise ValueError()
        manual_recoveries = state.get('manualRecoveries', {})
        dated_ids = {v for ts in ids.values() for v in ts.values()}
        if not isinstance(manual_recoveries, dict) or any(pid not in dated_ids or not isinstance(notes, list) or not notes or any(not isinstance(n, str) or not n.strip() or len(n) > 2000 for n in notes) for pid, notes in manual_recoveries.items()):
            raise ValueError()
        advance_links = state.get('permitAdvances', {})
        if not isinstance(advance_links, dict):
            raise ValueError()
        used = set()
        for pid, entries in advance_links.items():
            if pid not in dated_ids or not isinstance(entries, list) or not entries:
                raise ValueError()
            permit_day, teacher = next((day, t) for day, teachers in ids.items() for t, value in teachers.items() if value == pid)
            for entry in entries:
                if not isinstance(entry, dict) or set(entry) != {'date', 'key'} or not isinstance(entry['date'], str) or not isinstance(entry['key'], str):
                    raise ValueError()
                ref = (entry['date'], entry['key'])
                assignment = state['asg'].get(ref[0], {}).get(ref[1], {})
                if ref in used or ref[0] > permit_day or assignment.get('manualAdvance') is not True or assignment.get('t') != 'MANUAL' or assignment.get('v') != teacher:
                    raise ValueError(f'Anticipo collegato al permesso del {permit_day}: rimuovi prima il collegamento.')
                used.add(ref)
        for assignments in state['asg'].values():
            for assignment in assignments.values():
                if 'manualAdvance' in assignment and (assignment['manualAdvance'] is not True or assignment.get('t') != 'MANUAL' or assignment.get('exceptional') is not True):
                    raise ValueError()
        permits = ledger(state)
        if any(p['remaining'] < 0 for p in permits.values()):
            raise ValueError()
        for day, assignments in state['asg'].items():
            for a in assignments.values():
                if 'accepted' in a and (type(a['accepted']) is not bool or not confirmation_eligible(a)):
                    raise ValueError()
                if a.get('t') != 'RP':
                    if 'permitId' in a:
                        raise ValueError()
                    continue
                p = permits.get(a.get('permitId'))
                if not p or p['teacher'] != a['v'] or (not usable(p, day) and a.get('expiredRecovery') is not True) or p['remaining'] < 0:
                    raise ValueError()
    except ValueError as exc:
        if str(exc).startswith('Anticipo collegato'):
            raise
        raise ValueError('Recuperi non validi: verificare riferimenti, scadenze e ore disponibili.') from None
    except (TypeError, KeyError, AttributeError, StopIteration):
        raise ValueError('Recuperi non validi: verificare riferimenti, scadenze e ore disponibili.') from None


def protect(state, pid, teacher, day, hours):
    p = ledger(state).get(pid)
    if p and p['recovered'] and (hours is None or teacher != p['teacher'] or len(hours) < p['recovered']
            or any(r['date'] > deadline(day) for r in p['recoveries'])
            or any(r['date'] > day for r in p['advances'])):
        raise ValueError('Permesso con recuperi collegati: risolvi prima i recuperi manuali o le assegnazioni RP interessate.')
