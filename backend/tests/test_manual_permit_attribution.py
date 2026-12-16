import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from backend.manual_permit_attribution import attribute


class ManualPermitAttributionTest(unittest.TestCase):
    def test_targeted_backfill_is_idempotent_and_preserves_existing_author(self):
        with tempfile.TemporaryDirectory() as tmp:
            data, auth = str(Path(tmp) / 'data'), str(Path(tmp) / 'auth')
            state = {'manualPermits': {'a': {'hours': 3}, 'b': {'hours': 2}}, 'manualPermitCreators': {'b': 'centrale'}, 'asg': {'x': 1}}
            with sqlite3.connect(data) as db:
                db.execute('CREATE TABLE documents (key TEXT, value TEXT)')
                db.execute('INSERT INTO documents VALUES (?,?)', ('state', json.dumps(state)))
            with sqlite3.connect(auth) as db:
                db.execute('CREATE TABLE accounts (id TEXT, username TEXT, name TEXT)')
                db.execute('INSERT INTO accounts VALUES (?,?,?)', ('123', 'fab', 'Fabiola Fabretti'))
            with self.assertRaises(ValueError):
                attribute(data, auth, 'wrong')
            self.assertEqual(attribute(data, auth, '123', check=True), 1)
            self.assertEqual(attribute(data, auth, '123'), 1)
            self.assertEqual(attribute(data, auth, '123'), 0)
            with sqlite3.connect(data) as db:
                actual = json.loads(db.execute('SELECT value FROM documents').fetchone()[0])
            self.assertEqual(actual['manualPermits'], state['manualPermits'])
            self.assertEqual(actual['asg'], state['asg'])
            self.assertEqual(actual['manualPermitCreators']['b'], 'centrale')
            self.assertEqual(actual['manualPermitCreators']['a']['id'], '123')
            with sqlite3.connect(auth) as db:
                db.execute('INSERT INTO accounts VALUES (?,?,?)', ('456', 'other', 'Fabiola Fabretti'))
            with self.assertRaises(ValueError):
                attribute(data, auth, '123')
