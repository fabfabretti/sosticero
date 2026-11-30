"""Named class articulations and dated lesson scopes."""
from copy import deepcopy
from datetime import date

DAYS = ('lun', 'mar', 'mer', 'gio', 'ven')


def empty():
    return {'schema': 1, 'groups': [], 'scopes': []}


def _date(value):
    if not isinstance(value, str):
        raise ValueError('Data articolazione non valida.')
    try:
        if date.fromisoformat(value).isoformat() == value:
            return value
    except ValueError:
        pass
    raise ValueError('Data articolazione non valida.')


def _id(value):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= 200 and '|' not in value


def _interval(record):
    start = _date(record['start'])
    end = _date(record['end']) if record['end'] is not None else '9999-12-31'
    if end < start:
        raise ValueError('Fine articolazione precedente alla decorrenza.')
    return start, end


def validate(document):
    if not isinstance(document, dict) or set(document) != {'schema', 'groups', 'scopes'} or type(document['schema']) is not int or document['schema'] != 1 or not isinstance(document['groups'], list) or not isinstance(document['scopes'], list):
        raise ValueError('Archivio articolazioni non valido.')
    groups = {}
    for group in document['groups']:
        if not isinstance(group, dict) or set(group) != {'id', 'class', 'name', 'start', 'end'} or not all(_id(group[k]) for k in ('id', 'class', 'name')) or group['id'] in groups or group['id'].startswith(('Articolazioni:', 'Articolazione-ignota:', 'Gruppo:', 'Lezione:')):
            raise ValueError('Articolazione non valida o duplicata.')
        _interval(group)
        groups[group['id']] = group
    for a in groups.values():
        for b in groups.values():
            if a['id'] >= b['id'] or a['class'] != b['class'] or a['name'].casefold() != b['name'].casefold():
                continue
            a1, a2 = _interval(a)
            b1, b2 = _interval(b)
            if a1 <= b2 and b1 <= a2:
                raise ValueError('Nome articolazione duplicato nella classe.')
    periods = {}
    for scope in document['scopes']:
        if not isinstance(scope, dict) or set(scope) != {'class', 'slot', 'groups', 'start', 'end', 'basis'} or not _id(scope['class']) or not isinstance(scope['slot'], str) or len(scope['slot'].split('|')) != 3 or not all(scope['slot'].split('|')) or not isinstance(scope['basis'], dict) or not isinstance(scope['basis'].get('classes'), list) or any(not isinstance(c, str) for c in scope['basis']['classes']):
            raise ValueError('Associazione articolazione non valida.')
        teacher, weekday, hour = scope['slot'].split('|')
        if not _id(teacher) or weekday not in DAYS or hour not in ('1', '2', '3', '4', '5', '6', '7'):
            raise ValueError('Ora o classe dell’associazione non valida.')
        start, end = _interval(scope)
        selected = scope['groups']
        if selected is not None and (not isinstance(selected, list) or any(not isinstance(g, str) or g not in groups or groups[g]['class'] != scope['class'] for g in selected) or len(set(selected)) != len(selected)):
            raise ValueError('Gruppi della lezione non validi.')
        if selected:
            for identifier in selected:
                a, b = _interval(groups[identifier])
                if start < a or end > b:
                    raise ValueError('Associazione fuori dal periodo del gruppo.')
        key = (scope['class'], scope['slot'])
        for a, b in periods.setdefault(key, []):
            if start <= b and a <= end:
                raise ValueError('Associazioni articolazione sovrapposte.')
        periods[key].append((start, end))
    return document


def on_day(document, day):
    _date(day)
    active = lambda r: r['start'] <= day and (r['end'] is None or day <= r['end'])
    return {'groups': [deepcopy(g) for g in document['groups'] if active(g)],
            'scopes': [deepcopy(s) for s in document['scopes'] if active(s)]}


def resolve(document, dataset, day, override_document=None, sources=None):
    """Resolve active mappings without mutating the timetable or hiding conflicts."""
    active = on_day(document, day)
    scopes, conflicts = [], []
    for scope in active['scopes']:
        teacher, rest = scope['slot'].split('|', 1)
        owner = (sources or {}).get(teacher, teacher)
        owner = dataset.get('teachers', {}).get(owner, {}).get('coveredBy', owner)
        if owner != teacher:
            scope = dict(scope, slot=f'{owner}|{rest}')
        lesson = dataset['lessons'].get(scope['slot'])
        if lesson != scope['basis']:
            conflicts.append(scope)
        else:
            scopes.append(scope)
    if override_document:
        from . import overrides
        for original in list(conflicts):
            teacher, weekday, hour = original['slot'].split('|')
            appointment = dataset['teachers'].get(teacher, {}).get('staffingPeriod', {}).get('id')
            record = overrides.selected(override_document, teacher, day, appointment) or overrides.selected(override_document, teacher, day)
            if not record or record['reset']:
                continue
            for patch in record['groups']:
                if patch['before'].get(f'{weekday}|{hour}') != original['basis']:
                    continue
                for target, value in patch['after'].items():
                    slot = f'{teacher}|{target}'
                    related = original['class'] in (value or {}).get('classes', []) or (
                        original['class'] not in original['basis']['classes'] and
                        bool(set(original['basis']['classes']) & set((value or {}).get('classes', []))))
                    if value and related and dataset['lessons'].get(slot) == value and not any(s['class'] == original['class'] and s['slot'] == slot for s in scopes):
                        conflicts.append(dict(original, slot=slot))
    return {'groups': active['groups'], 'scopes': scopes, 'conflicts': conflicts}


def lesson_scope(dataset, slot, parent):
    """Return group IDs for a lesson, or None for explicitly unknown scope."""
    active = dataset.get('articulations', {})
    groups = {g['id'] for g in active.get('groups', []) if g['class'] == parent}
    if any(s['class'] == parent and s['slot'] == slot for s in active.get('conflicts', [])):
        return None
    scope = next((s for s in active.get('scopes', []) if s['class'] == parent and s['slot'] == slot), None)
    if scope is not None:
        return None if scope['groups'] is None else set(scope['groups']) or groups or {parent}
    # A class without articulations is a single indivisible scope.
    return groups or {parent}


def remaining(dataset, state, day, hour, slot, parent):
    """Find the students of a lesson still present after class/group absences."""
    absent = state.get('cf', {}).get(day, {})
    if hour in absent.get(parent, []):
        return set()
    scope = lesson_scope(dataset, slot, parent)
    if scope is None:
        known = {g['id'] for g in dataset.get('articulations', {}).get('groups', []) if g['class'] == parent}
        return set() if known and all(hour in absent.get(group, []) for group in known) else None
    return {group for group in scope if hour not in absent.get(group, [])}


def coverage(dataset, state, day, hour, slot, parent, exclude=''):
    """Return the present scope while respecting recorded entry/exit assignments."""
    result = remaining(dataset, state, day, hour, slot, parent)
    if result == set():
        return result
    for key, assignment in state.get('asg', {}).get(day, {}).items():
        parts = key.split('|')
        if key == exclude or len(parts) != 3 or parts[1] != str(hour) or assignment.get('v') not in ('ENTRA', 'ESCE'):
            continue
        if assignment.get('c') == parent:
            return set()
        if result is not None:
            result.difference_update(assignment.get('groups', []))
            result.discard(assignment.get('c'))
    return result


def validate_catalog(document, history):
    """Validate references against all imported timetable versions."""
    validate(document)
    from . import appointments
    teachers = set(appointments.catalog(history))
    classes = {c for v in history['versions'] for c in v['dataset']['classes']}
    for group in document['groups']:
        if group['class'] not in classes or group['id'] in classes:
            raise ValueError('Classe o identità articolazione non valida.')
    for scope in document['scopes']:
        if scope['class'] not in classes or scope['slot'].split('|')[0] not in teachers:
            raise ValueError('Docente o classe articolazione sconosciuti.')
    return document
