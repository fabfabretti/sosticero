import unittest
import tempfile
from pathlib import Path

from backend.storage import Store

from backend import teacher_names


class CanonicalNamesTest(unittest.TestCase):
    def test_migrates_full_label_and_historical_ids(self):
        history = {'versions': [
            {'dataset': {'teachers': {'old': {'id': 'old', 'name': 'Old'}}}},
            {'dataset': {'teachers': {'current': {'id': 'current', 'name': 'Imported'}}}},
        ]}
        overrides = {'schema': 1, 'teachers': {'old': {'name': 'New', 'originalName': 'Former'}}}
        result = teacher_names.canonical_from_legacy(history, overrides)
        self.assertEqual(result['teachers'], {'old': 'New (Former)', 'current': 'Imported'})
        self.assertEqual(teacher_names.canonical_from_legacy(history, overrides), result)

    def test_rejects_unknown_override_and_invalid_canonical_name(self):
        history = {'versions': []}
        with self.assertRaises(ValueError):
            teacher_names.canonical_from_legacy(history, {'schema': 1, 'teachers': {'missing': {'name': 'A', 'originalName': 'B'}}})
        with self.assertRaises(ValueError):
            teacher_names.validate_canonical({'schema': 1, 'teachers': {'a': 'bad\nname'}}, {'a'})

    def test_transaction_rollback_and_repeat_preserves_edits(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp) / 'db.sqlite')
            history = {'versions': [{'dataset': {'teachers': {'a': {'id': 'a', 'name': 'Old'}}}}]}
            legacy = {'schema': 1, 'teachers': {'a': {'name': 'New', 'originalName': 'Former'}}}
            with store.connect() as db:
                store.write(db, 'teacherNameOverrides', legacy)
            with self.assertRaises(RuntimeError):
                with store.connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    teacher_names.migrate_canonical(store, db, history)
                    raise RuntimeError('rollback')
            with store.connect() as db:
                self.assertIsNone(store.read(db, 'teacherNames'))
                teacher_names.migrate_canonical(store, db, history)
                store.write(db, 'teacherNames', {'schema': 1, 'teachers': {'a': 'Edited'}})
            with store.connect() as db:
                self.assertEqual(teacher_names.migrate_canonical(store, db, history)['teachers']['a'], 'Edited')
