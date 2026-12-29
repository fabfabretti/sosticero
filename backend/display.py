"""Minimal public projection of today's assigned substitute teachers."""
import unicodedata
from datetime import date

from .domain import rows, auto_availability, DAYS
from .hour_types import activity_label
from .campus_notices import groups as campus_notice_groups
from .confirmation import statuses


def project(dataset, state, day, campus):
    current = {row['k']: row for row in rows(dataset, state, day)}
    notices = campus_notice_groups(dataset, state, day)
    confirmation = statuses(state, day, notices)
    teachers = {}
    changes = {}
    incomplete = False
    for key, assignment in state['asg'].get(day, {}).items():
        row = current.get(key)
        if not row or row['sede'] not in ('centrale', 'succursale'):
            incomplete = True
            continue
        if row['sede'] != campus:
            continue
        teacher = {'name': 'Dirigente'} if assignment['v'] == 'DIR' else dataset['teachers'].get(assignment['v'])
        if assignment['v'] in ('ENTRA', 'ESCE'):
            changes.setdefault((row.get('label', row['c']), assignment['v']), []).append(row['h'])
            continue
        if assignment['v'] in ('UNCOVERED', 'KEEP_CLASS'):
            continue
        if not teacher:
            incomplete = True
            continue
        item = teachers.setdefault(assignment['v'], dict(name=teacher['name'], slots=[]))
        unconfirmed = confirmation.get(key) is False
        item['slots'].append(dict(**({'unconfirmed': True} if unconfirmed else {}), period=row['h'], classe=row.get('label', row['c']), room=row['aula'] or 'Aula n.d.', kind='Compresenza articolazione' if assignment.get('t') == 'CG' else activity_label(assignment.get('t', ''), dataset.get('_hourTypes')),
                                  replaced=[dataset['teachers'][i]['name'] for i in row['ids']]))
    for teacher in teachers.values():
        teacher['slots'].sort(key=lambda slot: (slot['period'], slot['classe']))
    ordered = sorted(teachers.values(), key=lambda t: ''.join(
        c for c in unicodedata.normalize('NFD', t['name'].casefold()) if not unicodedata.combining(c)))
    schedule = [dict(classe=classe, action=action, period=(max if action == 'ENTRA' else min)(hours))
                for (classe, action), hours in sorted(changes.items())]
    manual = state.get('dis', {}).get(day, {})
    automatic = auto_availability(dataset, state, day)
    weekday = DAYS[date.fromisoformat(day).weekday()]
    available = {}
    for hour in range(1, 8):
        names = []
        for teacher_id in manual.keys() | automatic.keys():
            if hour not in manual.get(teacher_id, []) and hour not in automatic.get(teacher_id, {}):
                continue
            teacher = dataset['teachers'].get(teacher_id)
            if not teacher:
                continue
            site = state.get('disSites', {}).get(day, {}).get(teacher_id) if hour in manual.get(teacher_id, []) else None
            if site not in ('centrale', 'succursale'):
                site = dataset.get('lessons', {}).get(f'{teacher_id}|{weekday}|{hour}', {}).get('site')
            if site in ('centrale', 'succursale') and site != campus:
                continue
            used = any(a.get('v') == teacher_id and key.split('|')[1] == str(hour)
                       for key, a in state.get('asg', {}).get(day, {}).items() if len(key.split('|')) > 1)
            names.append(dict(name=teacher['name'] + ('' if site in ('centrale', 'succursale') else ' (sede non indicata)'), used=used))
        available[str(hour)] = sorted(names, key=lambda item: item['name'].casefold())
    return dict(teachers=ordered, changes=schedule, incomplete=incomplete, available=available)
