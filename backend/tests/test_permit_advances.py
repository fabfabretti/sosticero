import copy
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from backend import backup, recovery
from backend.storage import EMPTY
from backend.tests.test_recovery import RecoveryTest, DAY
from backend.tests.test_recovery import fixture
from backend.tests.client import TestClient
from backend.main import create_app


class PermitAdvancesTest(unittest.TestCase):
    def test_available_linked_and_invalid_advances(self):
        state = {key: {} for key in EMPTY}
        state['permessi'] = {'2026-10-12': {'t': [2, 3]}}
        state['permitIds'] = {'2026-10-12': {'t': 'permit'}}
        state['asg'] = {'2026-10-10': {'absent|2|1A': {'v': 't', 't': 'MANUAL', 'exceptional': True, 'manualAdvance': True}}}
        self.assertEqual(len(recovery.advances(state)), 1)
        state['permitAdvances'] = {'permit': [{'date': '2026-10-10', 'key': 'absent|2|1A'}]}
        recovery.validate(state)
        self.assertEqual(recovery.ledger(state)['permit']['remaining'], 1)
        self.assertEqual(recovery.advances(state), [])
        state['asg']['2026-10-12'] = {'absent|3|1A': {'v': 't', 't': 'RP', 'permitId': 'permit'}}
        recovery.validate(state)
        self.assertEqual(recovery.ledger(state)['permit']['remaining'], 0)
        invalid = copy.deepcopy(state)
        invalid['permitAdvances']['permit'].append(dict(invalid['permitAdvances']['permit'][0]))
        with self.assertRaises(ValueError):
            recovery.validate(invalid)
        invalid = copy.deepcopy(state)
        invalid['permessi']['2026-10-09'] = invalid['permessi'].pop('2026-10-12')
        invalid['permitIds']['2026-10-09'] = invalid['permitIds'].pop('2026-10-12')
        with self.assertRaises(ValueError):
            recovery.validate(invalid)
        invalid = copy.deepcopy(state)
        invalid['asg']['2026-10-10']['absent|2|1A']['v'] = 'another'
        with self.assertRaises(ValueError):
            recovery.validate(invalid)
        invalid = copy.deepcopy(state)
        invalid['permessi']['2026-10-12']['t'] = [2]
        with self.assertRaises(ValueError):
            recovery.validate(invalid)
        state['asg']['2026-10-10'].clear()
        with self.assertRaisesRegex(ValueError, '2026-10-12'):
            recovery.validate(state)


class PermitAdvanceApiTest(RecoveryTest):
    def test_competing_permits_cannot_allocate_the_same_advance(self):
        key = 'absent|1|1A'
        self.client.post('/api/assignments', json=dict(day=DAY, key=key, value='rp', category='MANUAL_ADVANCE', exceptional=True)).raise_for_status()
        ref = {'date': DAY, 'key': key}
        def save(day):
            return self.client.post('/api/permessi', json=dict(day=day, id='rp', hours=[2], advances=[ref])).status_code
        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = sorted(pool.map(save, [DAY, '2026-10-19']))
        self.assertEqual(statuses, [200, 409])

    def test_stale_reconciliation_cannot_reuse_an_advance(self):
        key = 'absent|1|1A'
        self.client.post('/api/assignments', json=dict(day=DAY, key=key, value='rp', category='MANUAL_ADVANCE', exceptional=True)).raise_for_status()
        ref = {'date': DAY, 'key': key}
        self.permit(DAY, hours=[2], advances=[ref])
        result = self.client.post('/api/permessi', json=dict(day='2026-10-19', id='rp', hours=[2], advances=[ref]))
        self.assertEqual(result.status_code, 409)
        self.assertNotIn('2026-10-19', self.register()['permessi'])

    def test_reconcile_unlink_and_archive(self):
        key = 'absent|1|1A'
        body = dict(day=DAY, key=key, value='rp', category='MANUAL_ADVANCE', exceptional=True)
        self.client.post('/api/assignments', json=body).raise_for_status()
        available = self.register()['advances']
        self.assertEqual([(a['teacher'], a['date'], a['key']) for a in available], [('rp', DAY, key)])
        ref = {'date': DAY, 'key': key}
        self.permit(DAY, hours=[2], advances=[ref])
        entry = self.register()['recoveries'][DAY]['rp']
        self.assertEqual(entry['remaining'], 0)
        self.assertEqual(entry['advances'][0]['key'], key)
        self.assertEqual(self.register()['advances'], [])
        self.assertEqual(self.client.post('/api/assignments', json=dict(day=DAY, key=key, value=None)).status_code, 422)
        self.assertEqual(self.client.post('/api/assignments', json={**body, 'category': 'MANUAL'}).status_code, 422)
        self.assertEqual(self.client.post('/api/assignments', json={**body, 'value': 'normal'}).status_code, 422)
        self.assertEqual(self.client.post('/api/assignments', json={**body, 'key': 'absent|2|1A', 'replace_key': key}).status_code, 422)
        self.permit(DAY, hours=[2], original_day=DAY, original_id='rp')
        self.assertEqual(self.register()['recoveries'][DAY]['rp']['advances'][0]['key'], key)
        self.assertEqual(self.client.post('/api/permessi', json=dict(day=DAY, id='rp', hours=None)).status_code, 422)
        archive = self.client.get('/api/export').json()
        invalid = copy.deepcopy(archive)
        next(iter(invalid['permitAdvances'].values())).append(ref)
        self.assertEqual(self.client.post('/api/import', json=invalid).status_code, 422)
        self.client.post('/api/import', json=archive).raise_for_status()
        saved = backup.backup_database(str(self.path), str(Path(self.tmp.name) / 'backups'))
        backup.restore_backup(str(self.path), saved['path'])
        self.assertEqual(self.register()['recoveries'][DAY]['rp']['advances'][0]['key'], key)
        self.permit(DAY, hours=[2], original_day=DAY, original_id='rp', advances=[])
        self.assertEqual(len(self.register()['advances']), 1)
        self.client.post('/api/assignments', json=dict(day=DAY, key=key, value=None)).raise_for_status()

    def test_legacy_archive_without_advances(self):
        archive = self.client.get('/api/export').json()
        archive.pop('permitAdvances')
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['permitAdvances'], {})

    def test_replace_manual_recovery_with_advance_atomically(self):
        key = 'absent|1|1A'
        self.client.post('/api/assignments', json=dict(day=DAY, key=key, value='rp', category='MANUAL_ADVANCE', exceptional=True)).raise_for_status()
        self.permit(DAY, hours=[2])
        self.permit(DAY, hours=[2], original_day=DAY, original_id='rp', manual_recoveries=['External'])
        self.permit(DAY, hours=[2], original_day=DAY, original_id='rp', manual_recoveries=[], advances=[{'date': DAY, 'key': key}])
        result = self.register()['recoveries'][DAY]['rp']
        self.assertEqual((result['remaining'], result['manualRecoveries'], len(result['advances'])), (0, [], 1))


class CrossCampusAdvanceTest(unittest.TestCase):
    def test_advance_can_be_used_at_another_campus(self):
        with tempfile.TemporaryDirectory() as tmp:
            app = create_app(Path(tmp) / 'test.sqlite')
            client = TestClient(app)
            raw = fixture()
            for entry in raw['orario']:
                if entry['docente'] == 'absent':
                    entry['sede'] = 'succursale'
            client.post('/api/timetable', json=raw).raise_for_status()
            client.post('/api/entries', json=dict(day=DAY, group='abs', id='absent', hours=[1])).raise_for_status()
            client = TestClient(app, campus='succursale')
            key = 'absent|1|1A'
            client.post('/api/assignments', json=dict(day=DAY, key=key, value='rp', category='MANUAL_ADVANCE', exceptional=True)).raise_for_status()
            client.post('/api/permessi', json=dict(day=DAY, id='rp', hours=[2], advances=[{'date': DAY, 'key': key}])).raise_for_status()
            self.assertEqual(client.get('/api/permessi').json()['recoveries'][DAY]['rp']['remaining'], 0)
