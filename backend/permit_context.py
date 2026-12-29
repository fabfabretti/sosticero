"""Small, date-effective scheduling facts used by the permit screen."""
from . import appointments, timetables, teacher_names, student_groups
from .domain import SITES


def project(dataset, names):
    teachers = teacher_names.teachers(dataset['teachers'], names)
    fields = ('id', 'name', 'code', 'role', 'retired', 'unavailable')
    hours, sites, period_sites = {}, {}, {}
    for key, lesson in dataset['lessons'].items():
        teacher, weekday, hour = key.split('|')
        hours.setdefault(teacher, {}).setdefault(weekday, []).append(int(hour))
        period_sites.setdefault(teacher, {}).setdefault(weekday, {})[hour] = lesson.get('site')
        if lesson.get('site') in SITES:
            sites.setdefault(teacher, set()).add(lesson['site'])
    for group in dataset.get('studentGroups', []):
        hours.setdefault(group['teacher'], {}).setdefault(group['day'], []).append(group['hour'])
        sites.setdefault(group['teacher'], set()).add(group['site'])
        period_sites.setdefault(group['teacher'], {}).setdefault(group['day'], {})[str(group['hour'])] = group['site']
    return dict(teachers={i: {k: t[k] for k in fields if k in t} for i, t in teachers.items()},
                hours={i: {d: sorted(set(h)) for d, h in days.items()} for i, days in hours.items()},
                sites={i: [s for s in SITES if s in values] for i, values in sites.items()}, periodSites=period_sites)


def versions(history, names):
    # Project each boundary before resolving the next; never retain full copies.
    return [dict(effective=day, dataset=project(timetables.dataset(history, day or '0001-01-01'), names))
            for day in [None, *sorted(set(appointments.boundaries(history)) | student_groups.boundaries(history.get('_studentGroups', student_groups.empty())))]]
