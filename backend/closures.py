"""Validation and impact planning for dated school closures."""
from datetime import date

from . import campus_notices, confirmation
from .domain import HOURS, SITES, rows


def validate(value):
    if not isinstance(value, dict):
        raise ValueError('Chiusure non valide.')
    for day, sites in value.items():
        try:
            valid_day = isinstance(day, str) and date.fromisoformat(day).isoformat() == day
        except ValueError:
            valid_day = False
        if not valid_day or not isinstance(sites, dict) or not sites or set(sites) - set(SITES):
            raise ValueError('Chiusure non valide.')
        for hours in sites.values():
            if not isinstance(hours, list) or not hours or any(type(h) is not int or h not in HOURS for h in hours) or len(hours) != len(set(hours)):
                raise ValueError('Ore di chiusura non valide.')
    return value


def validate_contexts(value):
    if not isinstance(value, dict):
        raise ValueError('Contesti delle chiusure non validi.')
    for day, slots in value.items():
        try:
            valid_day = isinstance(day, str) and date.fromisoformat(day).isoformat() == day
        except ValueError:
            valid_day = False
        if not valid_day or not isinstance(slots, dict):
            raise ValueError('Contesti delle chiusure non validi.')
        for key, slot in slots.items():
            if not isinstance(slot, dict) or set(slot) - {'group'} != {'teacher', 'h', 'classes', 'site', 'provenance', 'manual', 'permit'}:
                raise ValueError('Contesti delle chiusure non validi.')
            if not isinstance(slot['teacher'], str) or type(slot['h']) is not int or slot['h'] not in HOURS or key != f"{slot['teacher']}|{slot['h']}" or slot['site'] not in (*SITES, None):
                raise ValueError('Contesti delle chiusure non validi.')
            if not isinstance(slot['classes'], list) or any(not isinstance(c, str) or not c or '|' in c for c in slot['classes']) or slot['provenance'] not in ('recorded', 'reconstructed') or any(type(slot[f]) is not bool for f in ('manual', 'permit')):
                raise ValueError('Contesti delle chiusure non validi.')
            if 'group' in slot:
                from . import student_groups
                student_groups.validate(dict(schema=1, records=[slot['group']]))
                if slot['group']['teacher'] != slot['teacher'] or slot['group']['hour'] != slot['h']:
                    raise ValueError('Contesti delle chiusure non validi.')
    return value


def impact(ds, state, day, sites, facts=None):
    """Find assignments affected by a proposed closure before changing state."""
    current = {row['k']: row for row in rows(ds, state, day)}
    notices = campus_notices.groups(ds, state, day)
    result = []
    for key, assignment in state['asg'].get(day, {}).items():
        hour = int(key.split('|')[1])
        if not any(hour in hours for hours in sites.values()):
            continue
        row = current.get(key)
        slot = (facts or {}).get('days', {}).get(day, {}).get('absences', {}).get('|'.join(key.split('|')[:2]), {})
        site = slot.get('site') or (row['sede'] if row else assignment.get('paidContext', {}).get('site'))
        if site in SITES and hour not in sites.get(site, []):
            continue
        guarded = (confirmation.eligible(assignment) or key in notices or assignment.get('v') in ('ENTRA', 'ESCE')
                   or assignment.get('manualAdvance') is True or 'accepted' in assignment or 'communicated' in assignment
                   or 'campusNotice' in assignment or assignment.get('notified') is True)
        result.append(dict(key=key, hour=hour, site=site, teacher=assignment['v'], guarded=guarded, unknown=site not in SITES))
    return result
