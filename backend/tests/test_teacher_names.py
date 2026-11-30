import copy
from pathlib import Path
import tempfile
import unittest

from backend.tests.client import TestClient
from backend.main import create_app
from backend.storage import Store
from backend import teacher_names
from backend.tests.test_recovery import fixture, DAY
from backend.tests.timetable_helpers import import_version


class TeacherNamesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'app.sqlite'
        self.client = TestClient(create_app(self.path))
        self.raw = fixture()
        self.client.post('/api/timetable', json=self.raw).raise_for_status()

    def rename(self, person='rp', name='Correct Name', previous='rp'):
        return self.client.post('/api/teacher-name', json={'teacher': person, 'name': name, 'previous': previous})

    def test_rename_is_canonical_and_stale_edits_fail(self):
        self.rename().raise_for_status()
        self.assertEqual(self.client.get('/api/orari').json()['dataset']['teachers']['rp']['name'], 'Correct Name')
        self.assertEqual(self.client.get('/api/staffing').json()['people']['rp']['name'], 'Correct Name')
        self.assertEqual(self.rename(name='Stale').status_code, 409)
        self.assertEqual(self.rename(name='  ', previous='Correct Name').status_code, 422)
        self.assertEqual(self.client.post('/api/orari/name', json={}).status_code, 404)
        self.assertEqual(TestClient(create_app(self.path)).get('/api/orari').json()['dataset']['teachers']['rp']['name'], 'Correct Name')

    def test_import_preserves_name_and_archives_round_trip(self):
        self.rename().raise_for_status()
        raw = copy.deepcopy(self.raw)
        next(t for t in raw['docenti'] if t['id'] == 'rp')['nome_originale'] = 'New import'
        raw['docenti'].append({'id': 'new', 'nome_originale': 'New Teacher'})
        import_version(self.client, raw, '2026-10-19').raise_for_status()
        imported = self.client.get('/api/orari?day=2026-10-19').json()['dataset']['teachers']
        self.assertEqual(imported['rp']['name'], 'Correct Name')
        self.assertEqual(imported['new']['name'], 'New Teacher')
        archive = self.client.get('/api/export').json()
        self.assertEqual(archive['schema'], 15)
        self.rename(name='Later', previous='Correct Name').raise_for_status()
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['teacherNames'], archive['teacherNames'])
        legacy = copy.deepcopy(archive)
        legacy['schema'] = 13
        legacy.pop('teacherNames')
        legacy['teacherNameOverrides'] = {'schema': 1, 'teachers': {'rp': {'name': 'Current', 'originalName': 'Original'}}}
        self.client.post('/api/import', json=legacy).raise_for_status()
        self.assertEqual(self.client.get('/api/orari').json()['dataset']['teachers']['rp']['name'], 'Current (Original)')
        before = self.client.get('/api/export').json()
        older = copy.deepcopy(before)
        older['schema'] = 5
        older.pop('teacherNames')
        self.client.post('/api/import', json=older).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['teacherNames'], before['teacherNames'])
        incomplete = copy.deepcopy(before)
        incomplete['teacherNames']['teachers'].pop('rp')
        self.assertEqual(self.client.post('/api/import', json=incomplete).status_code, 422)
        legacy['teacherNameOverrides']['teachers']['missing'] = {'name': 'A', 'originalName': 'B'}
        self.assertEqual(self.client.post('/api/import', json=legacy).status_code, 422)
        self.assertEqual(self.client.get('/api/export').json(), before)

    def test_startup_migrates_legacy_once(self):
        self.client.post('/api/entries', json={'day': DAY, 'group': 'abs', 'id': 'rp', 'hours': [1]}).raise_for_status()
        before = self.client.get('/api/export').json()['abs']
        store = Store(self.path)
        with store.connect() as db:
            db.execute("DELETE FROM documents WHERE key='teacherNames'")
            store.write(db, 'teacherNameOverrides', {'schema': 1, 'teachers': {'rp': {'name': 'Current', 'originalName': 'Original'}}})
        client = TestClient(create_app(self.path))
        self.assertEqual(client.get('/api/orari').json()['dataset']['teachers']['rp']['name'], 'Current (Original)')
        self.assertEqual(client.get('/api/export').json()['abs'], before)
        client.post('/api/teacher-name', json={'teacher': 'rp', 'name': 'Edited', 'previous': 'Current (Original)'}).raise_for_status()
        self.assertEqual(TestClient(create_app(self.path)).get('/api/orari').json()['dataset']['teachers']['rp']['name'], 'Edited')

    def test_managed_person_can_be_renamed_without_changing_ownership(self):
        store = Store(self.path)
        with store.connect() as db:
            document = store.read(db, 'teacherAppointments', {'schema': 1, 'people': {}, 'sources': {}, 'absences': [], 'appointments': []})
            document['people']['managed'] = {'id': 'managed', 'name': 'Managed', 'code': '', 'role': 'curricolare', 'classe_concorso': ''}
            store.write(db, 'teacherAppointments', document)
        self.rename('managed', 'Renamed managed', 'Managed').raise_for_status()
        self.assertEqual(self.client.get('/api/teacher-access').json()['people']['managed']['name'], 'Renamed managed')
        with store.connect() as db:
            self.assertEqual(store.read(db, 'teacherAppointments')['people']['managed']['name'], 'Managed')

    def test_inbox_matches_only_canonical_name_and_refuses_ambiguity(self):
        source = {'a': {'name': 'Imported'}, 'b': {'name': 'Other'}}
        names = {'schema': 1, 'teachers': {'a': 'New (Former)', 'b': 'New (Former)'}}
        self.assertEqual(teacher_names.matches(source, names, 'new (former)'), ['a', 'b'])
        self.assertEqual(teacher_names.matches(source, names, 'Former'), [])
        self.assertEqual(teacher_names.matches(source, names, 'Imported'), [])

    def test_non_admin_cannot_rename(self):
        other = TestClient(create_app(self.path), campus='succursale')
        self.assertEqual(other.post('/api/teacher-name', json={'teacher': 'rp', 'name': 'No', 'previous': 'rp'}).status_code, 403)
