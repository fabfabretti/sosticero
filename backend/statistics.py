"""Dated operational facts and reporting; no database or HTTP dependencies."""
from collections import Counter
from copy import deepcopy
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from . import student_groups
from .domain import HOURS, SITES, absences, lesson, rows, validate_assignment

OUTCOMES = ('covered', 'uncovered', 'late', 'early', 'pending')
ABSENCE_KINDS = ('last_minute', 'strike', 'assembly', 'trip', 'planned', 'unclassified')
MANUAL = {'UNCOVERED': 'uncovered', 'ENTRA': 'late', 'ESCE': 'early'}
BUILTIN_COVERAGE = {'C', 'CG', 'TC', 'D', 'DIS', 'UTC', 'UTS', 'DIR', 'MANUAL', 'PAID', 'RP', 'SPECIAL', 'UNCOVERED'}


def coverage_category(assignment):
    value = assignment['t']
    if value.startswith('activity:'):
        code = value.removeprefix('activity:')
        return value if code in BUILTIN_COVERAGE else code
    return value


def empty():
    return dict(schema=1, days={})


def sync(ds, state, facts, days=None, reconstructed=False, revalidate=False):
    """Refresh only affected dates, keeping context for unchanged absence slots."""
    result = deepcopy(facts)
    if days is None:
        days = set(state['abs']) | set(state.get('permessi', {})) | set(state['asg']) | set(facts['days'])
    for day in days:
        current_ds = ds(day) if callable(ds) else ds
        old = result['days'].get(day, {})
        slots = {}
        for teacher, hours in absences(state, day, current_ds).items():
            for h in hours:
                key = f'{teacher}|{h}'
                context = old.get('absences', {}).get(key)
                if context is None:
                    l = lesson(current_ds, teacher, day, h)
                    context = dict(teacher=teacher, h=h, classes=l['classes'][:] if l else [],
                                   site=l.get('site') if l else None,
                                   provenance='reconstructed' if reconstructed else 'recorded')
                    group = student_groups.at(current_ds, teacher, day, h)
                    if group:
                        context['group'] = deepcopy(group)
                        if not l:
                            context['site'] = group['site']
                slots[key] = dict(context, manual=h in state['abs'].get(day, {}).get(teacher, []),
                                  permit=h in state.get('permessi', {}).get(day, {}).get(teacher, []))
        demands = {}
        articulated = {g['class'] for g in current_ds.get('articulations', {}).get('groups', [])}
        for slot in slots.values():
            for cls in slot['classes']:
                if cls in articulated:
                    continue
                if slot['h'] in state['cf'].get(day, {}).get(cls, []):
                    continue
                key = f"{slot['h']}|{cls}"
                row = demands.setdefault(key, dict(h=slot['h'], c=cls, ids=[], site=None))
                row['ids'].append(slot['teacher'])
            if slot.get('group'):
                group = slot['group']
                cls = student_groups.row_class(group)
                key = f"{slot['h']}|{cls}"
                demands[key] = dict(h=slot['h'], c=cls, ids=[slot['teacher']], site=group['site'])
        if articulated or current_ds.get('articulations', {}).get('scopes'):
            for current in rows(current_ds, state, day):
                participants = current.get('participants', [])
                if participants:
                    for part in participants:
                        demands.pop(f"{current['h']}|{part['c']}", None)
                elif current.get('parent', current['c']) not in articulated:
                    continue
                key = f"{current['h']}|{current['c']}"
                demand = dict(h=current['h'], c=current['c'], ids=list(current['ids']), site=current['sede'])
                if current.get('label'):
                    demand['label'] = current['label']
                demands[key] = demand
        assignments = state['asg'].get(day, {})
        used = set()
        issues = []
        daily_rows = None
        for key, row in demands.items():
            row['ids'].sort()
            canonical = row['ids'][0]
            if row['site'] is None:
                row['site'] = slots[f"{canonical}|{row['h']}"]['site']
            row['key'] = f"{canonical}|{row['h']}|{row['c']}"
            a = assignments.get(row['key'])
            row.update(outcome='pending', assignment=deepcopy(a), eligible=True, valid=True)
            if a:
                used.add(row['key'])
                previous = old.get('demand', {}).get(key)
                # A replacement timetable cannot invalidate previously captured cover.
                if previous and previous.get('assignment') == a and not revalidate:
                    row['eligible'] = previous['eligible']
                else:
                    try:
                        if daily_rows is None:
                            daily_rows = {r['k']: r for r in rows(current_ds, state, day)}
                        validate_assignment(current_ds, state, day, row['key'], a['v'], exceptional=True, saved=True, daily_rows=daily_rows)
                    except ValueError:
                        row['eligible'] = False
                row['valid'] = row['eligible']
                if a['v'] not in (*MANUAL, 'DIR', 'KEEP_CLASS'):
                    absent = row['h'] in absences(state, day, current_ds).get(a['v'], [])
                    booked = any(k != row['key'] and int(k.split('|')[1]) == row['h'] and v['v'] == a['v'] for k, v in assignments.items())
                    if absent or booked:
                        row['valid'] = False
                if row['valid']:
                    row['outcome'] = MANUAL.get(a['v'], 'covered')
                else:
                    issues.append(row['key'])
        issues.extend(k for k in assignments if k not in used)
        if slots or assignments:
            result['days'][day] = dict(absences=slots, demand=demands, issues=sorted(issues))
        else:
            result['days'].pop(day, None)
    return result


def validate(facts, ds, state):
    """Validate saved context and derived values without using today's timetable."""
    try:
        if not isinstance(facts, dict) or set(facts) != {'schema', 'days'} or type(facts['schema']) is not int or facts['schema'] != 1 or not isinstance(facts['days'], dict):
            raise ValueError()
        expected = {(d, f'{i}|{h}') for d in set(state['abs']) | set(state.get('permessi', {})) | set(facts['days'])
                    for i, hours in absences(state, d, ds(d) if callable(ds) else ds).items() for h in hours}
        actual = set()
        for d, day in facts['days'].items():
            current_ds = ds(d) if callable(ds) else ds
            if date.fromisoformat(d).isoformat() != d or set(day) != {'absences', 'demand', 'issues'}:
                raise ValueError()
            for k, slot in day['absences'].items():
                if set(slot) - {'group'} != {'teacher', 'h', 'classes', 'site', 'provenance', 'manual', 'permit'}:
                    raise ValueError()
                if slot['teacher'] not in current_ds['teachers'] or type(slot['h']) is not int or slot['h'] not in HOURS or k != f"{slot['teacher']}|{slot['h']}":
                    raise ValueError()
                if slot['site'] not in (*SITES, None) or slot['provenance'] not in ('recorded', 'reconstructed'):
                    raise ValueError()
                if not isinstance(slot['classes'], list) or len(set(slot['classes'])) != len(slot['classes']) or any(not isinstance(c, str) or not c or '|' in c for c in slot['classes']):
                    raise ValueError()
                if any(type(slot[s]) is not bool for s in ('manual', 'permit')):
                    raise ValueError()
                if 'group' in slot:
                    student_groups.validate(dict(schema=1, records=[slot['group']]))
                    if slot['group']['teacher'] != slot['teacher'] or slot['group']['hour'] != slot['h']:
                        raise ValueError()
                actual.add((d, k))
            for row in day['demand'].values():
                if type(row.get('valid')) is not bool or type(row.get('eligible')) is not bool or row.get('outcome') not in OUTCOMES:
                    raise ValueError()
        refreshed = sync(ds, state, facts)
        legacy = deepcopy(refreshed)
        for day, data in legacy['days'].items():
            old_demand = facts['days'].get(day, {}).get('demand', {})
            data['demand'] = {k: v for k, v in data['demand'].items() if k in old_demand or not v['c'].startswith('Gruppo:')}
        if expected != actual or (refreshed != facts and legacy != facts):
            raise ValueError()
    except (ValueError, TypeError, KeyError, AttributeError, IndexError):
        raise ValueError('Fatti statistici non validi o incoerenti con l’archivio.') from None
    return refreshed


def report(facts, campus='total', period='all', start=None, end=None, today=None, *, state=None, teachers=None):
    today = today or datetime.now(ZoneInfo('Europe/Rome')).date()
    if campus not in ('total', *SITES) or period not in ('all', 'week', 'month', 'custom'):
        raise ValueError('Filtro statistiche non valido.')
    dates = sorted(d for d, f in facts['days'].items() if f['absences'])
    historical_dates = [d for d in dates if d <= today.isoformat()]
    if period == 'custom':
        if start is None or end is None or start > end:
            raise ValueError('Seleziona un intervallo di date valido.')
    else:
        start = (today - timedelta(days=today.weekday()) if period == 'week' else
                 today.replace(day=1) if period == 'month' else date.fromisoformat(historical_dates[0]) if historical_dates else today)
        end = today
    dates = [d for d in dates if start.isoformat() <= d <= end.isoformat()]
    state = state or {}
    teachers = teachers or {}
    absence_types = Counter()
    teacher_hours = Counter()
    teacher_dates = {}
    types = Counter()
    classes = Counter()
    unknown = dict(teacherHours=0, demand=0)
    provenance = Counter()
    issues = 0
    exceptional = 0
    daily = []
    hour_counts = {h: Counter() for h in HOURS}
    cells = {(w, h): Counter() for w in range(7) for h in HOURS}
    observations = {(w, h): [] for w in range(7) for h in HOURS}
    for d in dates:
        f = facts['days'][d]
        all_slots = list(f['absences'].values())
        all_rows = list(f['demand'].values())
        unknown['teacherHours'] += sum(s['site'] is None for s in all_slots)
        unknown['demand'] += sum(r['site'] is None for r in all_rows)
        slots = [s for s in all_slots if campus == 'total' or s['site'] == campus]
        for slot in slots:
            teacher = slot['teacher']
            kinds = [state.get(group, {}).get(d, {}).get(teacher)
                     for flag, group in (('manual', 'absenceKinds'), ('permit', 'permitKinds')) if slot.get(flag)]
            # Match the operational UI priority while counting overlapping sources once.
            kind = next((k for k in ABSENCE_KINDS if k in kinds), 'unclassified')
            absence_types[kind] += 1
            teacher_hours[teacher] += 1
            teacher_dates.setdefault(teacher, set()).add(d)
        rows = [r for r in all_rows if campus == 'total' or r['site'] == campus]
        provenance.update(s['provenance'] for s in slots)
        issues += len(f['issues'])
        count = dict(date=d, teachers=len({s['teacher'] for s in slots}), teacherHours=len(slots), demand=len(rows),
                     **{o: sum(r['outcome'] == o for r in rows) for o in OUTCOMES})
        count['coverageTypes'] = dict(Counter(coverage_category(r['assignment']) for r in rows if r['outcome'] == 'covered'))
        daily.append(count)
        weekday = date.fromisoformat(d).weekday()
        for h in HOURS:
            selected = [s for s in slots if s['h'] == h]
            counts = dict(teachers=len({s['teacher'] for s in selected}), teacherHours=len(selected),
                          demand=sum(r['h'] == h for r in rows))
            hour_counts[h].update(counts)
            cells[weekday, h].update(counts)
            observations[weekday, h].append(dict(date=d, **counts))
        for r in rows:
            group = next((s.get('group') for s in slots if s['h'] == r['h'] and s.get('group') and student_groups.row_class(s['group']) == r['c']), None)
            classes[student_groups.label(group) if group else r.get('label', r['c'])] += 1
            if r['outcome'] == 'covered':
                types[coverage_category(r['assignment'])] += 1
                exceptional += bool(r['assignment'].get('exceptional'))
    metrics = ('teachers', 'teacherHours', 'demand', *OUTCOMES)
    totals = {k: sum(d[k] for d in daily) for k in metrics}
    average = lambda n, denominator: n / denominator if denominator else None
    weekdays = []
    heatmap = []
    for w in range(7):
        days = [d for d in daily if date.fromisoformat(d['date']).weekday() == w]
        weekdays.append(dict(weekday=w, days=len(days), **{k: average(sum(d[k] for d in days), len(days)) for k in metrics}))
        for h in HOURS:
            heatmap.append(dict(weekday=w, hour=h, days=len(days), observations=observations[w, h], **{k: average(cells[w, h][k], len(days)) for k in ('teachers', 'teacherHours', 'demand')}))
    return dict(campus=campus, period=period, start=start.isoformat(), end=end.isoformat(), days=len(dates),
                totals=totals, averages={k: average(v, len(dates)) for k, v in totals.items()},
                coverage=average(totals['covered'] * 100, totals['demand']), daily=daily, weekdays=weekdays,
                hours=[dict(hour=h, **{k: average(hour_counts[h][k], len(dates)) for k in ('teachers', 'teacherHours', 'demand')}) for h in HOURS],
                heatmap=heatmap, types=dict(types), exceptional=exceptional,
                absenceTypes=[dict(kind=k, hours=absence_types[k], percentage=average(absence_types[k] * 100, totals['teacherHours']))
                              for k in ABSENCE_KINDS],
                teacherAbsences=sorted([dict(id=i, name=teachers.get(i, {}).get('name', i), hours=n, days=len(teacher_dates[i]))
                                        for i, n in teacher_hours.items()], key=lambda r: (-r['hours'], r['name'].casefold(), r['id'])),
                classes=[dict(name=c, demand=n) for c, n in classes.most_common()],
                worst=sorted(daily, key=lambda d: (-d['demand'], d['date']))[:10],
                unknown=unknown, provenance=dict(provenance), issues=issues)
