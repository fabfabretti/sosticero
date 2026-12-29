"""Scheduling rules: plain Python values, no HTTP or database dependencies."""
from collections import Counter
from hashlib import sha256
from enum import IntEnum
from datetime import date
import re
from .hour_types import canonical, activity_codes, activity_label, pot_family
from . import recovery, student_groups, articulations

HOURS = list(range(1, 8))
DAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']
SITES = ('centrale', 'succursale')
class CandidateTier(IntEnum):
    COMPRESENZA = 1
    ENTRY_EXIT = 2
    AVAILABLE = 3
    SAME_CAMPUS = 4
    OFFICE = 5
    OTHER_CAMPUS = 6
    UNKNOWN_CAMPUS = 7
    RECOVERY = 8
    EXCEPTIONAL = 9
    UNCOVERED = 10


LABELS = {'C': 'Compresenza', 'POT': 'POT', 'D': 'A disposizione', 'UTC': 'UTC',
          'UTS': 'UTS', 'DIS': 'DI.S', 'TC': 'Rottura compresenza', 'DIR': 'Dirigente', 'SPECIAL': 'Entrata / uscita'}
# Denominazioni ufficiali classi di concorso (A/B: DPR 19/2016, AS: DM 255/2023). Codici non in tabella restano così come sono.
CDC_NAMES = {
    'A020': 'Fisica',
    'A021': 'Geografia',
    'A026': 'Matematica',
    'A034': 'Scienze e tecnologie chimiche',
    'A037': 'Costruzioni, tecnologie e tecniche di rappresentazione grafica',
    'A040': 'Tecnologie elettriche ed elettroniche',
    'A041': 'Scienze e tecnologie informatiche',
    'A042': 'Scienze e tecnologie meccaniche',
    'A045': 'Scienze economico-aziendali',
    'A046': 'Scienze giuridico-economiche',
    'A047': 'Scienze matematiche applicate',
    'A050': 'Scienze naturali, chimiche e biologiche',
    'A051': 'Scienze e tecnologie agrarie',
    'AB24': 'Lingue e culture straniere - inglese (secondaria di II grado)',
    'AC24': 'Lingue e culture straniere - spagnolo (secondaria di II grado)',
    'AS12': 'Discipline letterarie (secondaria di II grado)',
    'AS2A': 'Lingue e culture straniere - francese (secondaria di II grado)',
    'AS2B': 'Lingue e culture straniere - inglese (secondaria di II grado)',
    'AS2D': 'Lingue e culture straniere - tedesco (secondaria di II grado)',
    'AS48': 'Scienze motorie e sportive',
    'ADSS': 'Sostegno (secondaria di II grado)',
    'SOS': 'Sostegno',
    'IRC': 'Insegnamento della religione cattolica',
    'B003': 'Laboratori di fisica',
    'B012': 'Laboratori di scienze e tecnologie chimiche e microbiologiche',
    'B014': 'Laboratori di scienze e tecnologie delle costruzioni',
    'B015': 'Laboratori di scienze e tecnologie elettriche ed elettroniche',
    'B016': 'Laboratori di scienze e tecnologie informatiche',
    'B017': 'Laboratori di scienze e tecnologie meccaniche',
}


def normalize_dataset(data):
    if not isinstance(data, dict) or not isinstance(data.get('docenti'), list) or not isinstance(data.get('orario'), list):
        raise ValueError('Sono necessari docenti e orario.')
    teachers, lessons = {}, {}
    for t in data['docenti']:
        if not isinstance(t, dict):
            raise ValueError('Docente non valido.')
        i = t.get('id')
        if not isinstance(i, str) or not i or i in teachers or '|' in i:
            raise ValueError('ID docente mancante, duplicato o non valido.')
        if any(t.get(k) is not None and not isinstance(t[k], str) for k in ('nome_originale', 'sigla_untis', 'ruolo', 'classe_concorso')):
            raise ValueError('Anagrafica docente non valida.')
        teachers[i] = dict(id=i, name=t.get('nome_originale') or t.get('sigla_untis') or i,
                           code=t.get('sigla_untis', ''), role=t.get('ruolo', 'curricolare'),
                           classe_concorso=t.get('classe_concorso', ''))
    for l in data['orario']:
        if not isinstance(l, dict):
            raise ValueError('Lezione non valida.')
        i, d, h = l.get('docente'), l.get('giorno'), l.get('ora')
        if not isinstance(i, str) or not isinstance(d, str) or i not in teachers or d not in DAYS[:5] or type(h) is not int or h not in HOURS:
            raise ValueError('Docente, giorno o ora non valido.')
        key = f'{i}|{d}|{h}'
        if key in lessons:
            raise ValueError('Lezione duplicata: ' + key)
        classes = l.get('classi', [])
        if not isinstance(classes, list) or any(not isinstance(c, str) or not c or '|' in c for c in classes):
            raise ValueError('Classi non valide.')
        if l.get('sede') is not None and (not isinstance(l['sede'], str) or l['sede'] not in SITES):
            raise ValueError('Sede non valida.')
        if not isinstance(l.get('attivita_riconosciute') or [], list) or l.get('aula') is not None and not isinstance(l['aula'], str):
            raise ValueError('Attività o aula non valida.')
        labels = (l.get('attivita_riconosciute') or []) + [l.get('attivita_originale') or '']
        if any(not isinstance(v, str) or len(v) > 200 for v in labels):
            raise ValueError('Attività non valida.')
        original = l.get('attivita_originale') or ''
        code_labels = l.get('attivita_riconosciute') or []
        # Original text also contains teacher names and room/class annotations.
        if not code_labels and original.strip() and (not classes or re.fullmatch(r'[A-Za-z.]{2,8}', original.strip())):
            code_labels = [original]
        tokens = list(dict.fromkeys(canonical(v) for v in code_labels if canonical(v)))
        lessons[key] = dict(classes=classes, room=l.get('aula'), site=l.get('sede'),
                            special=next((v for v in tokens if v in ('POT', 'UTC', 'UTS', 'DIS')), ''),
                            activities=tokens, activityLabels=labels)
    warnings = data.get('anomalie') or []
    if not isinstance(warnings, list):
        raise ValueError('Anomalie non valide.')
    antonelli = [t['id'] for t in teachers.values() if t['name'].lower().startswith('antonelli ')]
    if len(antonelli) > 1:
        warnings = [*warnings, 'Possibile anagrafica duplicata Antonelli: ' + ', '.join(antonelli)]
    return dict(teachers=teachers, lessons=lessons, classes=sorted({c for l in lessons.values() for c in l['classes']}), warnings=warnings)


def lesson(ds, teacher, day, hour):
    return ds['lessons'].get(f'{teacher}|{DAYS[date.fromisoformat(day).weekday()]}|{hour}')


def school_closed(state, day, site, hour):
    closed = state.get('closures', {}).get(day, {})
    return hour in closed.get(site, []) if site in SITES else all(hour in closed.get(s, []) for s in SITES)


def class_out(state, day, cls, hour, exclude=''):
    return hour in state['cf'].get(day, {}).get(cls, []) or any(
        k != exclude and (a['c'] == cls or cls in a.get('groups', [])) and int(k.split('|')[1]) == hour and a['v'] in ('ENTRA', 'ESCE')
        for k, a in state['asg'].get(day, {}).items())


def lesson_out(ds, state, day, teacher, hour, value, exclude=''):
    if not value or not value['classes']:
        return False
    slot = f'{teacher}|{DAYS[date.fromisoformat(day).weekday()]}|{hour}'
    return all(articulations.coverage(ds, state, day, hour, slot, c, exclude) == set()
               if ds.get('articulations', {}).get('groups') else class_out(state, day, c, hour, exclude)
               for c in value['classes'])


def absences(state, day, ds=None):
    manual = state['abs'].get(day, {})
    permits = state.get('permessi', {}).get(day, {})
    from .appointments import derived
    continuous = derived(ds, day) if ds else {}
    closed = state.get('closures', {}).get(day, {})
    def open_hour(i, h):
        if not ds or not closed:
            return True
        value = lesson(ds, i, day, h)
        site = value.get('site') if value else None
        context = state.get('closureContexts', {}).get(day, {}).get(f'{i}|{h}')
        if context:
            site = context.get('site')
        if site not in SITES:
            from . import student_groups
            group = student_groups.at(ds, i, day, h)
            site = group.get('site') if group else None
        return not school_closed(state, day, site, h)
    return {i: sorted(h for h in set(manual.get(i, []) + permits.get(i, []) + continuous.get(i, [])) if open_hour(i, h))
            for i in manual.keys() | permits.keys() | continuous.keys()
            if not ds or not ds['teachers'].get(i, {}).get('coveredBy')}


def validate_permit(ds, teacher, hours):
    if teacher not in ds['teachers'] or not isinstance(hours, list) or not hours or any(type(h) is not int or h not in HOURS for h in hours) or len(set(hours)) != len(hours):
        raise ValueError('Docente o ore di permesso non validi.')


def class_commitment(l, policies=None):
    codes = activity_codes(l) if l else []
    return bool(l and l.get('classes') and len(codes) == 1 and (codes[0] == 'DIS' or pot_family(codes[0], policies)))


def rows(ds, state, day):
    groups, target_meta = {}, {}
    absent = absences(state, day, ds)
    saved_rows = state['asg'].get(day, {})
    for i, hours in absent.items():
        for h in hours:
            l = lesson(ds, i, day, h)
            for c in l['classes'] if l else []:
                group_info = [g for g in ds.get('articulations', {}).get('groups', []) if g['class'] == c]
                if class_commitment(l, ds.get('_hourTypes')) and not group_info and f'{i}|{h}|{c}' not in saved_rows and any(other != i and not (t.get('retired') or t.get('unavailable')) and h not in absent.get(other, []) and c in (lesson(ds, other, day, h) or {}).get('classes', []) for other, t in ds['teachers'].items()):
                    continue
                k = f'{i}|{h}|{c}'
                if not group_info:
                    if not class_out(state, day, c, h, k):
                        groups.setdefault((h, c), []).append((i, l))
                    continue
                slot = f'{i}|{DAYS[date.fromisoformat(day).weekday()]}|{h}'
                scope = articulations.lesson_scope(ds, slot, c)
                present = articulations.coverage(ds, state, day, h, slot, c, k)
                if present is None:
                    targets = [f'Articolazione-ignota:{i}:{c}']
                elif not present:
                    targets = []
                elif scope == {g['id'] for g in group_info} and present == scope:
                    targets = [c]
                elif len(present) == 1:
                    targets = list(present)
                else:
                    target = 'Articolazioni:' + sha256('\0'.join(sorted(present)).encode()).hexdigest()[:24]
                    target_meta[target] = (c, sorted(present))
                    targets = [target]
                for target in targets:
                    required = (set(target_meta[target][1]) if target in target_meta else
                                {g['id'] for g in group_info} if target == c else
                                {target} if not target.startswith('Articolazione-ignota:') else None)
                    if class_commitment(l, ds.get('_hourTypes')) and required is not None and f'{i}|{h}|{target}' not in saved_rows and any(
                        other != i and not (t.get('retired') or t.get('unavailable')) and h not in absent.get(other, [])
                        and c in (lesson(ds, other, day, h) or {}).get('classes', [])
                        and (other_scope := articulations.lesson_scope(ds, f'{other}|{DAYS[date.fromisoformat(day).weekday()]}|{h}', c)) is not None
                        and required <= other_scope for other, t in ds['teachers'].items()
                    ):
                        continue
                    groups.setdefault((h, target), []).append((i, l))
    result = []
    for (h, c), members in groups.items():
        # One class and period is one room: co-absent teachers share one row.
        members.sort(key=lambda m: (ds['teachers'][m[0]]['name'].casefold(), m[0]))
        canon = min(members, key=lambda m: (f'{m[0]}|{h}|{c}' not in saved_rows, m[0]))
        row = dict(id=canon[0], ids=[m[0] for m in members], h=h, c=c,
                   k=f'{canon[0]}|{h}|{c}', aula=canon[1]['room'], sede=canon[1]['site'])
        group = next((g for g in ds.get('articulations', {}).get('groups', []) if g['id'] == c), None)
        if group:
            row.update(parent=group['class'], groups=[group['id']], label=f"{group['class']} [{group['name']}]")
        elif any(g['class'] == c for g in ds.get('articulations', {}).get('groups', [])):
            row.update(parent=c, groups=sorted(g['id'] for g in ds['articulations']['groups'] if g['class'] == c))
        elif c in target_meta:
            parent, ids = target_meta[c]
            names = [g['name'] for g in ds['articulations']['groups'] if g['id'] in ids]
            row.update(parent=parent, groups=ids, label=parent + ' [' + ', '.join(sorted(names)) + ']')
        elif c.startswith('Articolazione-ignota:'):
            row.update(parent=c.split(':', 2)[2], label=c.split(':', 2)[2] + ' [articolazione da verificare]', unresolved=True)
        result.append(row)
    # A teacher's shared lesson is one commitment even when its participants
    # come from several classes. Merge rows linked by an absent teacher.
    weekday = DAYS[date.fromisoformat(day).weekday()]
    active_scopes = ds.get('articulations', {})
    shared_slots = {s['slot'] for s in active_scopes.get('scopes', []) + active_scopes.get('conflicts', [])
                    if s['class'] not in s['basis']['classes']}
    pending, result = result, []
    while pending:
        members = [pending.pop(0)]
        changed = True
        while changed:
            changed = False
            teachers = {i for member in members for i in member['ids']}
            for other in pending[:]:
                shared = teachers.intersection(other['ids'])
                if other['h'] == members[0]['h'] and any(f"{i}|{weekday}|{other['h']}" in shared_slots for i in shared):
                    members.append(other)
                    pending.remove(other)
                    changed = True
        if len(members) == 1:
            result.append(members[0])
            continue
        identifiers = sorted({m['c'] for m in members})
        target = 'Lezione:' + sha256('\0'.join(identifiers).encode()).hexdigest()[:24]
        teachers = sorted({i for member in members for i in member['ids']})
        row = dict(members[0], id=teachers[0], ids=teachers, c=target,
                   k=f"{teachers[0]}|{members[0]['h']}|{target}",
                   label=' + '.join(sorted(m.get('label', m['c']) for m in members)),
                   participants=members)
        for key in ('parent', 'groups', 'unresolved'):
            row.pop(key, None)
        if any(member.get('unresolved') for member in members):
            row['unresolved'] = True
        result.append(row)
    for group in student_groups.reviews(ds, state, day, absent):
        c = student_groups.row_class(group)
        source_teachers = []
        for source in group['sources']:
            cls = source['class']
            teachers = [i for i, t in ds['teachers'].items()
                        if i != group['teacher'] and not (t.get('retired') or t.get('unavailable'))
                        and group['hour'] not in absent.get(i, [])
                        and not student_groups.at(ds, i, day, group['hour'])
                        and not any(a['v'] == i and k.split('|')[1] == str(group['hour']) for k, a in saved_rows.items())
                        and (scheduled := lesson(ds, i, day, group['hour']))
                        and not class_commitment(scheduled, ds.get('_hourTypes'))
                        and cls in scheduled.get('classes', [])]
            source_teachers.append(dict(cls=cls, teachers=sorted(teachers), classOut=group['hour'] in state['cf'].get(day, {}).get(cls, [])))
        result.append(dict(id=group['teacher'], ids=[group['teacher']], h=group['hour'], c=c,
                           k=f"{group['teacher']}|{group['hour']}|{c}", aula=group['room'],
                           sede=group['site'], label=student_groups.label(group), sourceTeachers=source_teachers))
    return sorted(result, key=lambda r: (r['h'], r['c'], ds['teachers'][r['id']]['name']))


def rank_candidate(candidate, row):
    ty = candidate['ty']
    if ty == 'UNCOVERED':
        return CandidateTier.UNCOVERED
    if candidate.get('mergePriority'):
        return CandidateTier.COMPRESENZA
    if ty == 'PAID':
        return CandidateTier.RECOVERY
    if candidate.get('exceptional'):
        return CandidateTier.EXCEPTIONAL
    if candidate.get('sameClassActivity'):
        return CandidateTier.COMPRESENZA
    if ty in ('C', 'CG'):
        return CandidateTier.COMPRESENZA
    if ty == 'SPECIAL':
        return CandidateTier.ENTRY_EXIT
    if ty == 'KEEP_CLASS':
        return CandidateTier.ENTRY_EXIT
    if ty in ('D', 'DIS'):
        if not candidate.get('loc') or not row['sede']:
            return CandidateTier.UNKNOWN_CAMPUS
        return CandidateTier.AVAILABLE if candidate['loc'] == row['sede'] else CandidateTier.OTHER_CAMPUS
    if ty == 'DIR':
        return CandidateTier.OFFICE
    if ty in ('RP', 'PAID'):
        return CandidateTier.RECOVERY
    loc = candidate['loc']
    if not loc or not row['sede']:
        return CandidateTier.UNKNOWN_CAMPUS
    if loc != row['sede']:
        return CandidateTier.OTHER_CAMPUS
    return CandidateTier.OFFICE if ty in ('UTC', 'UTS') else CandidateTier.SAME_CAMPUS


def candidate_order(candidate):
    if candidate['ty'] == 'PAID':
        return (candidate['tier'], 0, 1, candidate['paidCount'], candidate['name'].casefold(), candidate['id'])
    return (candidate['tier'], -int(candidate['tier'] == CandidateTier.OTHER_CAMPUS and candidate['ty'] in ('D', 'DIS')),
            (0 if candidate.get('convenient') else 2) if candidate['ty'] == 'RP' else 0,
            not (candidate.get('inClass') or candidate.get('sameCdc')),
            candidate['today'], candidate['total'], candidate['name'].casefold(), candidate['id'])


def eligibility(ds, state, day, row, teacher, policies=None, saved=False):
    from .receptions import at
    if row.get('participants') and not any(part.get('unresolved') for part in row['participants']):
        for part in row['participants']:
            candidate = eligibility(ds, state, day, dict(part, k=row['k'], ids=row['ids']), teacher, policies, saved)
            if candidate and candidate['ty'] == 'CG':
                return candidate
    i, h = teacher['id'], row['h']
    reception = at(ds, i, day, h)
    if i in row['ids'] or (teacher.get('retired') or teacher.get('unavailable')):
        return None
    if student_groups.at(ds, i, day, h):
        return None
    l = lesson(ds, i, day, h)
    same_room = not l or not l.get('room') or not row.get('aula') or l['room'] == row['aula']
    manual = h in state['dis'].get(day, {}).get(i, [])
    ty = ''
    keys = []
    released = lesson_out(ds, state, day, i, h, l, row['k'])
    disabled = bool(l and l.get('disabled'))
    parent = row.get('parent')
    candidate_scope = (articulations.lesson_scope(ds, f"{i}|{DAYS[date.fromisoformat(day).weekday()]}|{h}", parent)
                       if parent and l and parent in l['classes'] else None)
    same_site = bool(l and l.get('site') and l['site'] == row['sede'])
    row_scope = set(row.get('groups', [row['c']]))
    unresolved_compresenza = bool(row.get('unresolved') and parent and l and parent in l['classes'] and same_site)
    uncertain_support = bool(parent and l and parent in l['classes'] and same_site and teacher['role'] == 'sostegno'
                             and (candidate_scope is None or row.get('unresolved')))
    same_class_activity = bool(class_commitment(l, policies or ds.get('_hourTypes')) and l['site'] and l['site'] == row['sede'] and same_room and ((not row.get('parent') and row['c'] in l['classes']) or (candidate_scope is not None and row_scope <= candidate_scope)))
    if (manual or released) and not disabled:
        ty, keys = 'D', ['derived:available']
    elif same_class_activity:
        code = activity_codes(l)[0]
        ty, keys = ('activity:' + code if pot_family(code, policies or ds.get('_hourTypes')) else 'C'), ['code:' + code]
    elif l and activity_codes(l):
        code = min(activity_codes(l), key=lambda code: (not pot_family(code, policies or ds.get('_hourTypes')), code not in ('DIS', 'UTC', 'UTS'), code))
        ty = 'activity:' + code if pot_family(code, policies or ds.get('_hourTypes')) else code
        keys = ['code:' + code for code in activity_codes(l)]
    elif uncertain_support or unresolved_compresenza:
        ty, keys = 'C', ['derived:co-support' if uncertain_support else 'derived:itp']
    elif candidate_scope is not None and candidate_scope.isdisjoint(row_scope) and candidate_scope and same_site:
        ty, keys = 'CG', ['derived:articulation']
    elif l and (((not row.get('parent')) and row['c'] in l['classes']) or (candidate_scope is not None and row_scope <= candidate_scope)) and same_site and same_room:
        ty, keys = 'C', ['derived:co-support' if teacher['role'] == 'sostegno' else 'derived:itp']
    elif l and l['classes'] and teacher['role'] == 'sostegno':
        ty, keys = 'TC', ['derived:support']
    elif l and l['classes'] and teacher['role'].upper() == 'ITP':
        shared = any(k != f"{i}|{DAYS[date.fromisoformat(day).weekday()]}|{h}" and k.endswith(f"|{DAYS[date.fromisoformat(day).weekday()]}|{h}") and set(other['classes']) & set(l['classes']) for k, other in ds['lessons'].items())
        if shared:
            if row['c'] not in l['classes'] or not l['site'] or l['site'] != row['sede'] or not same_room:
                if policies is None and not saved:
                    return None
                ty, keys = 'TC', ['derived:itp']
            else:
                ty, keys = 'C', ['derived:itp']
    if not ty and policies is not None and l and l['classes']:
        ty, keys = 'LESSON', ['derived:lesson']
    if not ty:
        return None
    policy = [policies[k] for k in keys] if policies is not None else []
    if policy and not all(p['visible'] for p in policy):
        return None
    # Staying in the covered class does not release a teacher from another lesson.
    codes = activity_codes(l) if l else []
    family = [c for c in codes if pot_family(c, policies or ds.get('_hourTypes'))]
    mixed_activity = bool(family and len(family) != len(codes))
    exceptional = disabled or mixed_activity or (ty == 'TC' and policies is None and not saved) or bool(not same_class_activity and ty != 'C' and policy and not all(p['available'] for p in policy))
    if exceptional and policy and not all(p['school'] is True for p in policy):
        return None
    loc = state['disSites'].get(day, {}).get(i) if manual else None
    location_type = ty.removeprefix('activity:')
    loc = loc or ('centrale' if location_type == 'UTC' else 'succursale' if location_type == 'UTS' else l['site'] if l else None)
    why = 'Assente' if h in absences(state, day, ds).get(i, []) else ''
    if not why and any(k != row['k'] and int(k.split('|')[1]) == h and a['v'] == i for k, a in state['asg'].get(day, {}).items()):
        why = 'Già assegnato in questa ora'
    label = ' / '.join(p['label'] for p in policy) or LABELS.get(ty, ty)
    if ty == 'CG':
        names = [g['name'] for g in ds.get('articulations', {}).get('groups', []) if g['id'] in candidate_scope]
        label = 'Compresenza - unisci articolazioni · ' + parent + ' [' + ', '.join(sorted(names)) + ']'
    if uncertain_support:
        label = 'Compresenza sostegno · articolazione da verificare'
    elif unresolved_compresenza:
        label = LABELS['C']
    elif same_class_activity:
        code = activity_codes(l)[0]
        label = ('Compresenza ' if pot_family(code, policies or ds.get('_hourTypes')) else 'Compresenza - ') + activity_label(code, policies or ds.get('_hourTypes'))
    elif l and activity_codes(l) and ty.removeprefix('activity:') in activity_codes(l):
        codes = activity_codes(l)
        family = [c for c in codes if pot_family(c, policies or ds.get('_hourTypes'))]
        other = [c for c in codes if c not in family]
        label = ' / '.join(activity_label(code, policies or ds.get('_hourTypes')) for code in family or codes)
        if family and other:
            label += ' · ⚠ Attività: ' + ' / '.join(other)
    if ty == 'C' and not same_class_activity and teacher['role'] not in ('sostegno', 'ITP'):
        label = LABELS['C']
    display_kind = label
    warnings = []
    if mixed_activity:
        display_kind = ('Compresenza ' if same_class_activity else '') + ' / '.join(activity_label(code, policies or ds.get('_hourTypes')) for code in family)
        warnings.append('Occupato: ' + ' / '.join(c for c in codes if c not in family))
    elif exceptional and not disabled:
        warnings.append('Occupato')
    if disabled:
        warnings.append('Ora disabilitata')
        label += ' · Ora disabilitata'
    if reception:
        exceptional = True
        label += ' · Ricevimento'
        warnings.append('A ricevimento')
        loc = loc or reception['site']
    return dict(id=i, name=teacher['name'], ty=ty, loc=loc, why=why, tag=why or ('Occupato · ' if exceptional else '') + label,
                typeLabel=label, displayKind=display_kind, warnings=warnings, color=policy[0]['color'] if policy else None, exceptional=exceptional,
                mergePriority=bool(ty == 'CG' and not disabled and not reception), sameClassActivity=same_class_activity, familyHour=ty.startswith('activity:'))


def rp_context(ds, state, day, row, teacher, details=False):
    h, site = row['h'], row['sede']
    commitments, teaching = {}, {}
    absent = absences(state, day, ds).get(teacher, [])
    for period in HOURS:
        l = lesson(ds, teacher, day, period)
        if not l or period in absent:
            continue
        if lesson_out(ds, state, day, teacher, period, l, row['k']):
            continue
        commitments[period] = l['site']
        if (l['classes'] and not activity_codes(l)) or any(c in ('UTS', 'UTC') or pot_family(c, ds.get('_hourTypes')) for c in activity_codes(l)):
            teaching[period] = l['site']
    for period in HOURS:
        group = student_groups.at(ds, teacher, day, period)
        if group and period not in absent:
            commitments[period] = teaching[period] = group['site']
    for key, a in state['asg'].get(day, {}).items():
        if key != row['k'] and a['v'] == teacher:
            period = int(key.split('|')[1])
            origin = lesson(ds, key.split('|')[0], day, period)
            commitments[period] = origin['site'] if origin else None
    reception_hours = {}
    weekday = DAYS[date.fromisoformat(day).weekday()]
    for reception in ds.get('receptions', []):
        if reception['teacher'] == teacher and reception['day'] == weekday and reception['hour'] not in absent:
            reception_hours[reception['hour']] = reception['site']
    travel = {period: [site] for period, site in commitments.items()}
    for period, campus in reception_hours.items():
        travel.setdefault(period, []).append(campus)
    sides = []
    before = [p for p in travel if p < h]
    after = [p for p in travel if p > h]
    if before:
        sides.append(max(before))
    if after:
        sides.append(min(after))
    for period in sides:
        for other in travel[period]:
            if site and other and site != other and not any(min(h, period) <= b < max(h, period) for b in (2, 4)):
                return (False, 'Cambio sede senza intervallo', '', False) if details else (False, 'Cambio sede senza intervallo', '')
    reception_near = h - 1 in reception_hours or h + 1 in reception_hours
    near = reception_near or h - 1 in teaching or h + 1 in teaching or (any(p < h for p in teaching) and any(p > h for p in teaching))
    known = bool(site) and all(teaching[p] for p in teaching if p == h - 1 or p == h + 1)
    known = known and all(all(travel[p]) for p in sides)
    explanation = ('Potenzialmente favorevole · sede da verificare' if reception_near else 'Sede da verificare') if near and not known else 'Ora favorevole' if near else 'Fuori dalle ore favorevoli'
    unknown = any(not campus for period in sides for campus in travel[period])
    return (bool(near and known), '', explanation, unknown) if details else (bool(near and known), '', explanation)


def rp_candidate(ds, state, day, row, teacher, permits):
    from .receptions import at
    i, h = teacher['id'], row['h']
    if i in row['ids'] or (teacher.get('retired') or teacher.get('unavailable')) or lesson(ds, i, day, h) or student_groups.at(ds, i, day, h) or at(ds, i, day, h) or h in state['dis'].get(day, {}).get(i, []):
        return None
    available = recovery.eligible(permits, i, day, ds.get('_showExpiredRecoveries', False))
    if not available:
        return None
    convenient, why, explanation = rp_context(ds, state, day, row, i)
    if h in absences(state, day, ds).get(i, []):
        why = 'Assente'
    elif any(k != row['k'] and int(k.split('|')[1]) == h and a['v'] == i for k, a in state['asg'].get(day, {}).items()):
        why = 'Già assegnato in questa ora'
    balance = sum(p['remaining'] for p in available)
    return dict(id=i, name=teacher['name'], ty='RP', loc=None, why=why,
                tag=why or f'{explanation} · {balance} ' + ('ora disponibile' if balance == 1 else 'ore disponibili'), typeLabel='RP · Recupero permesso',
                convenient=convenient, potential=explanation.startswith('Potenzialmente'), rpHours=balance, permitId=available[0]['id'], expiredRecovery=not recovery.usable(available[0], day))


def consultation(ds, state, day, hour, campus, policies):
    from . import paid
    paid_counts = paid.accepted_totals(state)
    permits = recovery.ledger(state)
    daily_load = Counter(a['v'] for a in state['asg'].get(day, {}).values())
    total_load = Counter(a['v'] for assignments in state['asg'].values() for a in assignments.values())
    weekly = {}
    for key, l in ds['lessons'].items():
        weekly.setdefault(key.split('|')[0], set()).update(l['classes'])
    result = []
    for site in SITES if campus == 'all' else (campus,):
        row = dict(h=hour, sede=site, ids=[], c='', aula=None, k='')
        for i, teacher in ds['teachers'].items():
            options = [eligibility(ds, state, day, row, teacher, policies) or rp_candidate(ds, state, day, row, teacher, permits),
                       paid.candidate(ds, state, day, row, teacher, paid_counts)]
            for c in options:
                if not c or c['why'] or (c.get('exceptional') and c['ty'] != 'PAID'):
                    continue
                if c['ty'] not in ('RP', 'PAID') and c['loc'] != site:
                    if campus != 'all' or c['loc'] or site != SITES[0]:
                        continue
                cdc = teacher.get('classe_concorso', '')
                result.append(dict(c, campus=site if c['ty'] in ('RP', 'PAID') else c['loc'],
                                   role=teacher['role'], cdc=cdc, cdcName=CDC_NAMES.get(cdc, cdc),
                                   clsWeek=sorted(weekly.get(i, set())), today=daily_load[i], total=total_load[i],
                                   tier=rank_candidate(c, row)))
    return sorted(result, key=lambda c: (c['campus'] or 'unknown', *candidate_order(c)))


def candidates(ds, state, day, row, policies=None, selected=None, saved=False):
    weekly = {}
    for k, l in ds['lessons'].items():
        if selected is None or k.startswith(f'{selected}|'):
            weekly.setdefault(k.split('|')[0], set()).update(l['classes'])
    result = []
    target_cdc = ds['teachers'][row['id']].get('classe_concorso', '')
    daily_load = Counter(a['v'] for a in state['asg'].get(day, {}).values())
    total_load = Counter(a['v'] for assignments in state['asg'].values() for a in assignments.values())
    permits = recovery.ledger(state, (day, row['k']))
    for t in ds['teachers'].values():
        if selected is not None and t['id'] != selected:
            continue
        c = eligibility(ds, state, day, row, t, policies, saved) or rp_candidate(ds, state, day, row, t, permits)
        if not c:
            continue
        cls = sorted(weekly.get(t['id'], set()))
        cdc = t.get('classe_concorso', '')
        result.append(dict(c, role=t['role'], cdc=cdc, cdcName=CDC_NAMES.get(cdc, cdc),
                           clsWeek=cls, inClass=row.get('parent', row['c']) in cls, sameCdc=bool(cdc and cdc == target_cdc)))
    from . import paid
    paid_counts = paid.accepted_totals(state)
    for t in ds['teachers'].values():
        if selected is not None and t['id'] != selected:
            continue
        c = paid.candidate(ds, state, day, row, t, paid_counts)
        if c:
            cdc = t.get('classe_concorso', '')
            cls = sorted(weekly.get(t['id'], set()))
            result.append(dict(c, role=t['role'], cdc=cdc, cdcName=CDC_NAMES.get(cdc, cdc),
                               clsWeek=cls, inClass=row.get('parent', row['c']) in cls, sameCdc=bool(cdc and cdc == target_cdc)))
    if selected in (None, 'DIR'):
        result.append(dict(id='DIR', name='Dirigente', ty='DIR', loc='centrale', why='', tag='Opzione manuale, da verificare'))
    if selected in (None, 'UNCOVERED'):
        result.append(dict(id='UNCOVERED', name='Scoperta', ty='UNCOVERED', loc=None, why='', tag='Emergenza: nessun supplente trovato'))
    if selected in (None, 'KEEP_CLASS') and 'sourceTeachers' in row:
        result.append(dict(id='KEEP_CLASS', name='Mantieni gli studenti nella classe', ty='KEEP_CLASS', typeLabel='Studenti nella classe', loc=None, why='', tag='Verifica e avvisa i docenti delle classi'))
    if selected in (None, 'ENTRA', 'ESCE') and row.get('participants'):
        for cid in ('ENTRA', 'ESCE'):
            if selected not in (None, cid):
                continue
            children = [next((c for c in candidates(ds, state, day, dict(part, k=row['k']), policies, selected=cid) if c['id'] == cid), None)
                        for part in row['participants']]
            if all(children):
                result.append(dict(children[0], enable=all(c['enable'] for c in children),
                                   info='Disponibile solo quando tutte le classi possono entrare o uscire.'))
        effective = []
    elif selected in (None, 'ENTRA', 'ESCE') and row.get('parent') and row.get('groups'):
        parent, wanted = row['parent'], set(row['groups'])
        weekday = DAYS[date.fromisoformat(day).weekday()]
        effective = [h for h in HOURS if any(
            parent in (lesson(ds, i, day, h) or {}).get('classes', []) and bool(
                (articulations.coverage(ds, state, day, h, f'{i}|{weekday}|{h}', parent, row['k']) or set()) & wanted)
            for i in ds['teachers'])]
    else:
        effective = [h for h in HOURS if any(row['c'] in (lesson(ds, i, day, h) or {}).get('classes', []) for i in ds['teachers']) and not class_out(state, day, row['c'], h, row['k'])] if selected in (None, 'ENTRA', 'ESCE') else []
    if effective:
        info = f'La classe entra alle {effective[0]} ed esce alle {effective[-1]}'
        for cid, title, boundary in [('ENTRA', 'Entra dopo', effective[0]), ('ESCE', 'Esce prima', effective[-1])]:
            if selected in (None, cid):
                result.append(dict(id=cid, name=title, ty='SPECIAL', loc=None, why='', tag='Da verificare',
                                   enable=row['h'] == boundary, info=info))
    for c in result:
        c['today'] = daily_load[c['id']] if c['id'] in ds['teachers'] else 0
        c['total'] = total_load[c['id']] if c['id'] in ds['teachers'] else 0
        c['tier'] = rank_candidate(c, row)
    return sorted(result, key=candidate_order)


def manual_candidates(ds, state, day, row):
    from .receptions import at
    result = []
    for i, teacher in ds['teachers'].items():
        warnings = []
        l = lesson(ds, i, day, row['h'])
        if l and not lesson_out(ds, state, day, i, row['h'], l, row['k']):
            warnings.append('Ora occupata: ' + (', '.join(l['classes']) or 'attività in orario'))
        if student_groups.at(ds, i, day, row['h']):
            warnings.append('Ora occupata: gruppo di alunni')
        if at(ds, i, day, row['h']):
            warnings.append('Ricevimento in questa ora')
        if row['h'] in absences(state, day, ds).get(i, []):
            warnings.append('Assente in questa ora')
        if any(k != row['k'] and int(k.split('|')[1]) == row['h'] and a['v'] == i for k, a in state['asg'].get(day, {}).items()):
            warnings.append('Già assegnato a una supplenza in questa ora')
        if (teacher.get('retired') or teacher.get('unavailable')):
            warnings.append('Docente non attivo')
        if teacher.get('retired') or teacher.get('unavailable'): continue
        result.append(dict(id=i, name=teacher['name'], ty='MANUAL', loc=None, why='', tag=' · '.join(warnings), today=0, total=0))
    return result


def validate_assignment(ds, state, day, key, value, policies=None, exceptional=False, saved=False, category=None, daily_rows=None):
    from .receptions import at
    old = state['asg'].get(day, {}).get(key)
    manual = category in ('MANUAL', 'MANUAL_PAID', 'MANUAL_ADVANCE') or saved and old and (old.get('t') == 'MANUAL' or old.get('manualPaid') is True) and old['v'] == value
    if manual:
        row = daily_rows.get(key) if daily_rows is not None else next((r for r in rows(ds, state, day) if r['k'] == key), None)
        if not row or value not in ds['teachers']:
            raise ValueError('Docente o supplenza non più presente.')
        if not exceptional:
            raise ValueError('Assegnazione manuale: conferma esplicita necessaria.')
        if ds['teachers'][value].get('retired') or ds['teachers'][value].get('unavailable'):
            raise ValueError('Docente non attivo: assenza prolungata o cattedra coperta.')
        if saved and old and old.get('manualPaid') is True:
            return dict(old)
        return dict(v=value, t='PAID' if category == 'MANUAL_PAID' else 'MANUAL', c=row['c'], exceptional=True, **({'manualPaid': True} if category == 'MANUAL_PAID' else {}), **({'manualAdvance': True} if category == 'MANUAL_ADVANCE' or saved and old and old.get('manualAdvance') is True else {}), **({'note': old['note']} if saved and old and old.get('note') else {}))
    if value in ds['teachers'] and int(key.split('|')[1]) in absences(state, day, ds).get(value, []):
        raise ValueError('Assente')
    row = daily_rows.get(key) if daily_rows is not None else next((r for r in rows(ds, state, day) if r['k'] == key), None)
    if not row:
        raise ValueError('Supplenza non più presente nell’orario o nelle assenze.')
    old = state['asg'].get(day, {}).get(key)
    if saved and old and old.get('t') == 'PAID' and old['v'] == value:
        from . import paid
        info = paid.slot(ds, state, day, row['h'], value, key, declared=False, exceptional=old.get('exceptional', False))
        if info['why'] or row['sede'] and row['sede'] not in info['sites']:
            raise ValueError(info['why'] or 'Cambio sede senza intervallo')
        return dict(old)
    if saved and old and old.get('t') == 'RP' and old['v'] == value:
        recovery.validate(state)
        if value not in ds['teachers'] or (ds['teachers'][value].get('retired') or ds['teachers'][value].get('unavailable')) or lesson(ds, value, day, row['h']) or student_groups.at(ds, value, day, row['h']) or at(ds, value, day, row['h']) or row['h'] in state['dis'].get(day, {}).get(value, []):
            raise ValueError('Recupero da verificare: docente non attivo o impegnato nell’orario.')
        _, why, _ = rp_context(ds, state, day, row, value)
        if why:
            raise ValueError(why)
        if row['h'] in absences(state, day, ds).get(value, []):
            raise ValueError('Assente')
        if any(k != key and int(k.split('|')[1]) == row['h'] and a['v'] == value for k, a in state['asg'].get(day, {}).items()):
            raise ValueError('Già assegnato in questa ora')
        return dict(old)
    # Saved assignments retain their recorded decision when global type policies change.
    c = next((c for c in candidates(ds, state, day, row, None if saved else policies, selected=value, saved=saved) if c['id'] == value and (c['ty'] == category if category else c['ty'] != 'PAID')), None)
    if not c or c['why']:
        raise ValueError(c['why'] if c else 'Candidato non disponibile.')
    if c.get('exceptional') and not exceptional:
        raise ValueError('Occupato: conferma esplicita necessaria.')
    if value == 'ENTRA' and not c.get('enable'):
        raise ValueError('Entra dopo disponibile solo alla prima ora effettiva della classe.')
    if value == 'ESCE' and not c.get('enable'):
        raise ValueError('Esce prima disponibile solo all’ultima ora effettiva della classe.')
    result = dict(v=value, t=c['ty'], c=row['c'])
    if value in ('ENTRA', 'ESCE'):
        if row.get('participants'):
            result['groups'] = sorted({g for part in row['participants'] for g in part.get('groups', [part['c']])})
        elif row.get('groups'):
            result['groups'] = row['groups']
    if c['ty'] == 'RP':
        result['permitId'] = c['permitId']
        if c.get('expiredRecovery'):
            result['expiredRecovery'] = True
    if c.get('exceptional'):
        result['exceptional'] = True
    return result


def out_reason(state, day, cls, hour):
    for k, a in state['asg'].get(day, {}).items():
        if a['c'] == cls and int(k.split('|')[1]) == hour and a['v'] in ('ENTRA', 'ESCE'):
            return f'{cls} entra dopo' if a['v'] == 'ENTRA' else f'{cls} esce prima'
    return f'{cls} classe fuori'


def auto_availability(ds, state, day):
    """Ore/cause in cui un docente è libero perché tutte le sue classi dell'ora sono fuori."""
    result = {}
    for i, t in ds['teachers'].items():
        if (t.get('retired') or t.get('unavailable')):
            continue
        hours = {}
        for h in HOURS:
            l = lesson(ds, i, day, h)
            if student_groups.at(ds, i, day, h) or not l or l.get('disabled') or not l['classes'] or school_closed(state, day, l.get('site'), h) or h in absences(state, day, ds).get(i, []):
                continue
            if lesson_out(ds, state, day, i, h, l):
                reasons = []
                for c in l['classes']:
                    if class_out(state, day, c, h):
                        reasons.append(out_reason(state, day, c, h))
                        continue
                    slot = f'{i}|{DAYS[date.fromisoformat(day).weekday()]}|{h}'
                    scope = articulations.lesson_scope(ds, slot, c) or set()
                    for group in ds.get('articulations', {}).get('groups', []):
                        if group['id'] in scope and class_out(state, day, group['id'], h):
                            reasons.append(out_reason(state, day, group['id'], h).replace(group['id'], f"{c} [{group['name']}]", 1))
                hours[h] = reasons
        if hours:
            result[i] = hours
    return result


def default_availability(ds, teacher, day):
    return [h for h in HOURS if not student_groups.at(ds, teacher, day, h) and not (lesson(ds, teacher, day, h) or {}).get('classes') and not (lesson(ds, teacher, day, h) or {}).get('disabled')]
