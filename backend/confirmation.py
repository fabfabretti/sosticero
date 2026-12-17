"""Confirmation capabilities shared by assignment actions and projections."""

ACCEPTANCE_TYPES = frozenset(('RP', 'PAID'))


def statuses(state, day, notices):
    result = {}
    for key, assignment in state['asg'].get(day, {}).items():
        states = []
        if assignment.get('t') in ACCEPTANCE_TYPES or 'accepted' in assignment:
            states.append(assignment.get('accepted') is True)
        if key in notices:
            states.append(notices[key]['accepted'] is True)
        if states:
            result[key] = all(states)
    return result
