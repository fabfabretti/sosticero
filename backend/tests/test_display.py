import copy
from datetime import datetime
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient as AnonymousClient

from backend.display import project
from backend.domain import normalize_dataset
from backend.main import create_app
from backend.storage import Store, EMPTY
from backend.tests.client import TestClient
from backend.tests.test_app import DAY, fixture
from backend.tests.timetable_helpers import import_version


class DisplayTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.path = root / 'app.sqlite'
        (root / 'index.html').write_text('<html>display entry</html>')
        with patch.dict('os.environ', STATIC_PATH=str(root)):
            self.app = create_app(self.path)
        self.client = AnonymousClient(self.app, base_url='http://localhost')
        self.addCleanup(self.client.close)
        self.store = Store(str(self.path))
        self.ds = normalize_dataset(fixture())
        self.ds['teachers']['pot']['name'] = 'Àlba'
        self.ds['lessons']['pot|lun|2']['site'] = 'succursale'
        self.ds['lessons']['absent|lun|2']['room'] = 'A12'
        self.state = copy.deepcopy(EMPTY)
        self.state['abs'][DAY] = {'absent': [2], 'support': [2]}
        self.state['asg'][DAY] = {
            'absent|2|1A': dict(v='pot', t='POT', c='1A'),
            'support|2|2A': dict(v='pot', t='POT', c='2A'),
        }
        self.state['absenceNotes'][DAY] = {'absent': 'PRIVATE NOTE'}
        self.save()
        clock = patch('backend.main.datetime')
        self.clock = clock.start()
        self.addCleanup(clock.stop)
        self.clock.now.return_value = datetime.fromisoformat(DAY + 'T09:00:00').replace(tzinfo=ZoneInfo('Europe/Rome'))

    def save(self):
        with self.store.connect() as db:
            self.store.write(db, 'dataset', self.ds)
            self.store.write(db, 'state', self.state)

    def get(self, campus='centrale'):
        return self.client.get('/api/display', params={'campus': campus})

    def test_minimal_current_campus_projection_preserves_multiple_classes(self):
        before = self.path.read_bytes()
        response = self.get()
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertEqual(set(data), {'day', 'campus', 'updated', 'teachers', 'changes', 'incomplete', 'available', 'defaultMode'})
        self.assertEqual(data['teachers'], [dict(name='Àlba', slots=[
            dict(period=2, classe='1A', room='A12', kind='POT', replaced=['absent']), dict(period=2, classe='2A', room='Aula n.d.', kind='POT', replaced=['support'])])])
        self.assertEqual(self.get('succursale').json()['teachers'], [])
        self.assertNotIn('PRIVATE', response.text)
        self.assertNotIn('absenceNotes', response.text)
        self.assertEqual(response.headers['cache-control'], 'no-store')
        self.assertEqual(self.path.read_bytes(), before)

    def test_availability_includes_manual_and_automatic_with_campus_and_usage(self):
        self.state['dis'][DAY] = {'pot': [2], 'dis': [1]}
        self.state['disSites'][DAY] = {'pot': 'centrale', 'dis': 'succursale'}
        with patch('backend.display.auto_availability', return_value={'support': {2: ['class out']}}):
            central = project(self.ds, self.state, DAY, 'centrale')['available']
            branch = project(self.ds, self.state, DAY, 'succursale')['available']
        self.assertIn(dict(name='Àlba', used=True), central['2'])
        self.assertTrue(any(item['name'].startswith('support') for item in central['2']))
        self.assertEqual(branch['1'], [dict(name='dis', used=False)])
        self.assertNotIn(dict(name='Àlba', used=True), branch['2'])

    def test_unconfirmed_only_for_required_acceptance(self):
        key = 'absent|2|1A'
        assignment = self.state['asg'][DAY][key]
        for kind in ('RP', 'PAID'):
            assignment.update(t=kind, accepted=False)
            self.assertTrue(project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0]['unconfirmed'])
            assignment['accepted'] = True
            self.assertNotIn('unconfirmed', project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0])
        assignment.update(t='D')
        assignment.pop('accepted')
        with patch('backend.display.campus_notice_groups', return_value={key: {'accepted': False}}):
            self.assertTrue(project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0]['unconfirmed'])
        with patch('backend.display.campus_notice_groups', return_value={key: {'accepted': True}}):
            self.assertNotIn('unconfirmed', project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0])
        with patch('backend.display.campus_notice_groups', return_value={}):
            self.assertNotIn('unconfirmed', project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0])

    def test_family_label_uses_current_policy(self):
        self.state['asg'][DAY]['absent|2|1A']['t'] = 'activity:CPO'
        self.ds['_hourTypes'] = {'code:CPO': {'potFamily': True}}
        kind = project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0]['kind']
        self.assertEqual(kind, 'POT/CPO')
        self.ds['_hourTypes']['code:CPO']['potFamily'] = False
        kind = project(self.ds, self.state, DAY, 'centrale')['teachers'][0]['slots'][0]['kind']
        self.assertEqual(kind, 'CPO')

    def test_other_campus_special_actions_orphans_and_unknown_campus(self):
        for special in ('ENTRA', 'ESCE', 'UNCOVERED'):
            state = copy.deepcopy(self.state)
            for a in state['asg'][DAY].values():
                a['v'] = special
            self.assertEqual(project(self.ds, state, DAY, 'centrale')['teachers'], [])
        missing = copy.deepcopy(self.state)
        missing['asg'][DAY] = {'absent|2|1A': dict(v='missing', t='D', c='1A')}
        self.assertEqual(project(self.ds, missing, DAY, 'centrale'), dict(teachers=[], changes=[], incomplete=True, available={str(h): [] for h in range(1, 8)}))
        self.ds['lessons']['support|lun|2']['site'] = 'succursale'
        self.state['asg'][DAY]['support|2|2A']['v'] = 'dis'
        self.state['asg'][DAY]['missing|1|1Z'] = dict(v='pot', t='POT', c='1Z')
        self.save()
        self.assertEqual(self.get().json()['teachers'][0]['slots'], [dict(period=2, classe='1A', room='A12', kind='POT', replaced=['absent'])])
        self.assertEqual(self.get('succursale').json()['teachers'][0]['name'], 'dis')
        self.assertTrue(self.get().json()['incomplete'])
        self.ds['lessons']['absent|lun|2']['site'] = None
        self.save()
        self.assertEqual(self.get().json()['teachers'], [])

    def test_dirigente_assignments_are_grouped_and_scoped_to_campus(self):
        for assignment in self.state['asg'][DAY].values():
            assignment.update(v='DIR', t='DIR')
        result = project(self.ds, self.state, DAY, 'centrale')
        self.assertEqual(result['teachers'], [dict(name='Dirigente', slots=[
            dict(period=2, classe='1A', room='A12', kind='DIR', replaced=['absent']),
            dict(period=2, classe='2A', room='Aula n.d.', kind='DIR', replaced=['support'])])])
        self.assertFalse(result['incomplete'])
        self.assertEqual(project(self.ds, self.state, DAY, 'succursale')['teachers'], [])

    def test_validation_authentication_and_no_public_writes(self):
        for url in ('/api/display', '/api/display?campus=both', '/api/display?campus=../export'):
            self.assertEqual(self.client.get(url).status_code, 422)
        for url in ('/api/day/' + DAY, '/api/orari', '/api/inbox', '/api/export', '/api/attachments/private', '/api/backups'):
            self.assertEqual(self.client.get(url).status_code, 401)
        before = self.path.read_bytes()
        for url in ('/api/display?campus=centrale', '/api/assignments'):
            self.assertIn(self.client.post(url, json={}).status_code, (401, 403))
        self.assertEqual(self.path.read_bytes(), before)

    def test_no_timetable_and_deep_link(self):
        with self.store.connect() as db:
            db.execute("DELETE FROM documents WHERE key='dataset'")
        self.assertEqual(self.get().status_code, 503)
        for campus in ('centrale', 'succursale'):
            response = self.client.get('/display?campus=' + campus)
            self.assertEqual(response.status_code, 200)
            self.assertIn('display entry', response.text)

    def test_effective_timetable_and_saved_display_names(self):
        client = TestClient(self.app)
        self.addCleanup(client.close)
        raw = fixture()
        import_version(client, raw, effective=DAY).raise_for_status()
        client.post('/api/teacher-name', json=dict(teacher='pot', name='Rossi (pot)', previous='pot')).raise_for_status()
        self.assertEqual(self.get().json()['teachers'][0]['name'], 'Rossi (pot)')
        client.post('/api/teacher-name', json=dict(teacher='absent', name='Bianchi (absent)', previous='absent')).raise_for_status()
        self.assertEqual(self.get().json()['teachers'][0]['slots'][0]['replaced'], ['Bianchi (absent)'])
        revised = copy.deepcopy(raw)
        for item in revised['orario']:
            if item['docente'] in ('absent', 'support'):
                item['sede'] = 'succursale'
        import_version(client, revised, effective='2026-10-19').raise_for_status()
        self.clock.now.return_value = datetime(2026, 10, 19, 9, tzinfo=ZoneInfo('Europe/Rome'))
        self.assertEqual(self.get().json()['teachers'], [])

    def test_alphabetical_display_order_and_no_ordinary_lessons(self):
        self.ds['teachers']['dis']['name'] = 'Anna'
        self.state['asg'][DAY]['support|2|2A']['v'] = 'dis'
        result = project(self.ds, self.state, DAY, 'centrale')
        self.assertEqual([t['name'] for t in result['teachers']], ['Àlba', 'Anna'])
        self.assertTrue(all(slot['period'] == 2 for t in result['teachers'] for slot in t['slots']))
        self.state['asg'][DAY] = {}
        self.assertEqual(project(self.ds, self.state, DAY, 'centrale'), dict(teachers=[], changes=[], incomplete=False, available={str(h): [] for h in range(1, 8)}))

    def test_replaced_names_include_all_co_absent_teachers(self):
        self.state['abs'][DAY]['co'] = [2]
        self.ds['teachers']['co']['name'] = 'Secondo docente'
        self.save()
        slots = self.get().json()['teachers'][0]['slots']
        self.assertEqual(slots[0]['replaced'], ['absent', 'Secondo docente'])
        self.assertEqual(slots[1]['replaced'], ['support'])

    def test_class_changes_are_grouped_by_campus_and_boundary(self):
        self.state['abs'][DAY]['absent'] = [1, 2, 3, 5, 6, 7]
        for hour in (1, 3, 5, 6, 7):
            self.ds['lessons'][f'absent|lun|{hour}'] = copy.deepcopy(self.ds['lessons']['absent|lun|2'])
        self.ds['lessons']['support|lun|2']['site'] = 'succursale'
        self.state['asg'][DAY] = {f'absent|{h}|1A': dict(v=v, t='SPECIAL', c='1A')
                                  for h, v in ((1, 'ENTRA'), (2, 'ENTRA'), (5, 'ESCE'), (6, 'ESCE'), (7, 'ESCE'))}
        self.state['asg'][DAY]['support|2|2A'] = dict(v='ENTRA', t='SPECIAL', c='2A')
        self.state['asg'][DAY]['missing|4|9A'] = dict(v='ENTRA', t='SPECIAL', c='9A')
        self.state['asg'][DAY]['absent|3|1A'] = dict(v='pot', t='POT', c='1A')
        self.save()
        result = self.get().json()
        expected = [dict(classe='1A', action='ENTRA', period=2), dict(classe='1A', action='ESCE', period=5)]
        self.assertEqual(result['changes'], expected)
        self.assertEqual(result['teachers'][0]['slots'][0]['period'], 3)
        self.assertTrue(result['incomplete'])
        self.assertEqual(self.get('succursale').json()['changes'], [dict(classe='2A', action='ENTRA', period=2)])
        del self.state['asg'][DAY]['absent|3|1A']
        self.save()
        self.assertEqual(self.get().json()['teachers'], [])
        self.assertEqual(self.get().json()['changes'], expected)
        self.ds['lessons']['absent|lun|5']['site'] = None
        self.save()
        self.assertEqual(self.get().json()['changes'][1]['period'], 6)
