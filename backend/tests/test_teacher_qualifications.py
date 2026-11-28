import unittest

from backend import paid_finance


class QualificationInitializationTest(unittest.TestCase):
    def test_initialization_preserves_choice_and_is_idempotent(self):
        history = {'versions': [{'effective': None, 'dataset': {'teachers': {
            'a': {'id': 'a', 'name': 'A', 'role': 'sostegno'},
            'b': {'id': 'b', 'name': 'B', 'role': 'ITP'},
        }, 'lessons': {}, 'classes': [], 'warnings': []}}]}
        config = paid_finance.empty()
        config['overrides']['a'] = 'diplomato'
        self.assertTrue(paid_finance.initialize_qualifications(history, config, '2026-11-27'))
        self.assertEqual(config['overrides'], {'a': 'diplomato', 'b': 'diplomato'})
        history['versions'][0]['dataset']['teachers']['b']['role'] = 'curricolare'
        self.assertFalse(paid_finance.initialize_qualifications(history, config, '2026-11-27'))
        self.assertEqual(config['overrides']['b'], 'diplomato')
        history['versions'][0]['dataset']['teachers']['c'] = {'id': 'c', 'name': 'C', 'role': 'curricolare'}
        self.assertTrue(paid_finance.initialize_qualifications(history, config, '2026-11-27'))
        self.assertEqual(config['overrides']['c'], 'laureato')
        self.assertEqual(config['overrides']['b'], 'diplomato')

    def test_migration_uses_current_role_for_all_assignment_dates(self):
        from copy import deepcopy
        from backend import timetables
        from backend.domain import normalize_dataset
        from backend.tests.test_recovery import fixture
        raw = fixture()
        raw['docenti'][1]['ruolo'] = 'ITP'
        history = timetables.baseline(normalize_dataset(raw))
        newer = deepcopy(history['versions'][0])
        newer['effective'] = '2026-11-01'
        newer['dataset']['teachers']['rp']['role'] = 'sostegno'
        history['versions'].append(newer)
        config = paid_finance.empty()
        config['sites']['centrale'].update(laureato=3000, diplomato=2500)
        state = {'asg': {'2026-10-01': {'a': {'t':'PAID','v':'rp','paidContext':{'site':'centrale'},'paidPrice':{'cents':2500,'classification':'diplomato'}}}}}
        paid_finance.initialize_qualifications(history, config, '2026-11-27')
        paid_finance.recalculate(history, state, config)
        self.assertEqual(state['asg']['2026-10-01']['a']['paidPrice'], {'cents':3000,'classification':'laureato'})


class QualificationApiTest(unittest.TestCase):
    def setUp(self):
        import tempfile
        from pathlib import Path
        from backend.main import create_app
        from backend.tests.client import TestClient
        from backend.tests.test_recovery import fixture
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.client = TestClient(create_app(Path(self.tmp.name) / 'test.sqlite'))
        data = fixture()
        data['docenti'][1]['ruolo'] = 'sostegno'
        self.client.post('/api/timetable', json=data).raise_for_status()

    def test_saved_qualification_validation_and_stale_finance(self):
        from backend.tests.auth_client import AuthenticatedClient
        other = AuthenticatedClient(self.client.app, campus='succursale')
        self.assertEqual(other.post('/api/teacher-qualification', json=dict(person='rp', qualification='diplomato', expected={})).status_code, 403)
        initial = self.client.get('/api/paid-finance').json()
        self.assertEqual(initial['config']['overrides']['rp'], 'laureato')
        payload = dict(person='rp', qualification='diplomato', expected=initial['expected'])
        self.client.post('/api/teacher-qualification', json=payload).raise_for_status()
        self.assertEqual(self.client.get('/api/paid-finance').json()['config']['overrides']['rp'], 'diplomato')
        self.assertEqual(self.client.post('/api/teacher-qualification', json=payload).status_code, 409)
        self.assertEqual(self.client.post('/api/paid-finance', json=dict(config=initial['config'], expected=initial['expected'])).status_code, 409)
        payload['qualification'] = 'invalid'
        self.assertEqual(self.client.post('/api/teacher-qualification', json=payload).status_code, 422)

    def test_new_person_qualification_and_archive_roundtrip(self):
        from backend.tests.test_recovery import DAY
        view = self.client.get('/api/staffing').json()
        doc = view['document']
        doc['people']['new-person'] = dict(id='new-person', name='Nuovo Docente', code='', role='sostegno', classe_concorso='')
        body = dict(document=doc, day=DAY, revision=view['revision'], qualifications={'new-person': 'diplomato'})
        preview = self.client.post('/api/staffing/preview', json=body)
        preview.raise_for_status()
        self.client.post('/api/staffing/apply', json=dict(body, token=preview.json()['token'])).raise_for_status()
        archive = self.client.get('/api/export').json()
        self.assertEqual(archive['paidFinance']['overrides']['new-person'], 'diplomato')
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/paid-finance').json()['config']['overrides']['new-person'], 'diplomato')
