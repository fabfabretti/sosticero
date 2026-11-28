"""Canonical teacher names keyed by stable person ID."""
import unicodedata


def empty():
    return dict(schema=1, teachers={})


def validate_legacy(document, catalog):
    if not isinstance(document, dict) or set(document) != {'schema', 'teachers'} or type(document['schema']) is not int or document['schema'] != 1 or not isinstance(document['teachers'], dict):
        raise ValueError('Nomi personalizzati non validi.')
    for identifier, names in document['teachers'].items():
        if identifier not in catalog or not isinstance(names, dict) or set(names) != {'name', 'originalName'}:
            raise ValueError('Riferimento docente o nome personalizzato non valido.')
        for value in names.values():
            if not isinstance(value, str) or not value.strip() or value != value.strip() or len(value) > 200 or any(unicodedata.category(c).startswith('C') for c in value):
                raise ValueError('Inserisci nomi validi, fino a 200 caratteri e senza caratteri di controllo.')
    return document


def catalog(history):
    from .appointments import catalog as people
    return set(people(history)) if history else set()


def teachers(source, document):
    return {identifier: dict(teacher, name=document['teachers'].get(identifier, teacher['name']))
            for identifier, teacher in source.items()}


def dataset(source, document):
    return dict(source, teachers=teachers(source['teachers'], document))


def normalize(value):
    return ' '.join(value.casefold().split())


def matches(source, document, value):
    wanted = normalize(value)
    return [i for i, teacher in teachers(source, document).items() if normalize(teacher['name']) == wanted]


def canonical_from_legacy(history, document):
    """Build canonical names from historical identities and legacy labels."""
    from .appointments import catalog as people
    catalog = people(history) if history else {}
    validate_legacy(document, set(catalog))
    result = {identifier: teacher['name'] for identifier, teacher in catalog.items()}
    for identifier, names in document['teachers'].items():
        result[identifier] = f"{names['name']} ({names['originalName']})"
    return validate_canonical(dict(schema=1, teachers=result), set(catalog))


def validate_canonical(document, catalog):
    if not isinstance(document, dict) or set(document) != {'schema', 'teachers'} or type(document['schema']) is not int or document['schema'] != 1 or not isinstance(document['teachers'], dict):
        raise ValueError('Nomi docenti non validi.')
    if set(document['teachers']) != catalog:
        raise ValueError('Anagrafica nomi docenti incompleta o incompatibile.')
    for identifier, name in document['teachers'].items():
        if identifier not in catalog or not isinstance(name, str) or not name.strip() or name != name.strip() or len(name) > 403 or any(unicodedata.category(c).startswith('C') for c in name):
            raise ValueError('Riferimento docente o nome non valido.')
    return document


def migrate_canonical(store, db, history):
    """Initialize canonical names once within the caller's transaction."""
    existing = store.read(db, 'teacherNames')
    if existing is not None:
        return validate_canonical(existing, catalog(history))
    names = canonical_from_legacy(history, store.read(db, 'teacherNameOverrides', empty()))
    store.write(db, 'teacherNames', names)
    db.execute("DELETE FROM documents WHERE key='teacherNameOverrides'")
    return names
