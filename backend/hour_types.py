"""Global hour policies; imported and derived identities never collide."""
import re
import secrets

DERIVED = {'lesson': 'Lezione', 'itp': 'Compresenza ITP', 'support': 'Rottura compresenza',
           'co-support': 'Compresenza sostegno', 'articulation': 'Compresenza articolazione', 'available': 'A disposizione'}
PALETTE = ('blue', 'green', 'purple', 'amber', 'rose', 'teal')


def canonical(value):
    return re.sub(r'[.\s]', '', value).upper()


def activity_codes(l):
    return l.get('activities', [l['special']] if l.get('special') else [])


def pot_family(code, policies):
    return code == 'POT' or bool((policies or {}).get('code:' + code, {}).get('potFamily', False))


def activity_label(code, policies):
    code = code.removeprefix('activity:')
    return 'POT/' + code if code != 'POT' and pot_family(code, policies) else code


def merge_types(ds, existing):
    result = dict(existing)
    if result.get('derived:support', {}).get('label') == 'Sostegno':
        result['derived:support'] = dict(result['derived:support'], label='Rottura compresenza')
    labels = {'derived:' + k: v for k, v in DERIVED.items()}
    for l in (ds or {}).get('lessons', {}).values():
        labels.update({'code:' + c: c for c in activity_codes(l)})
    for key, label in labels.items():
        if key not in result:
            known = key in ('code:POT', 'code:UTC', 'code:UTS', 'code:DIS', 'derived:available')
            school = False if key == 'code:GM' else True if known or key.startswith('derived:') else None
            result[key] = dict(label=label, available=known, visible=known or key in ('derived:itp', 'derived:support', 'derived:co-support', 'derived:articulation'), school=school, color=secrets.choice(PALETTE))
    return result


def validate_types(data):
    if not isinstance(data, dict):
        raise ValueError('Tipi di ora non validi.')
    for key, p in data.items():
        if (not isinstance(key, str) or not key.startswith(('code:', 'derived:')) or not key.split(':', 1)[1]
                or not isinstance(p, dict) or set(p) not in ({'label', 'available', 'visible', 'school', 'color'}, {'label', 'available', 'visible', 'school', 'color', 'potFamily'})
                or not isinstance(p['label'], str) or not p['label'] or len(p['label']) > 200
                or type(p['available']) is not bool or type(p['visible']) is not bool
                or p['school'] is not None and type(p['school']) is not bool
                or p['color'] not in PALETTE
                or 'potFamily' in p and (type(p['potFamily']) is not bool or not key.startswith('code:') or key == 'code:POT' and not p['potFamily'])):
            raise ValueError('Regola tipo di ora non valida.')
    return data
