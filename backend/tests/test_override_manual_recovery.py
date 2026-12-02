from unittest.mock import patch
from backend.tests.test_recovery import RecoveryTest
from backend import overrides


class OverrideRecoveryTest(RecoveryTest):
    def setUp(self):
        with patch.dict('os.environ', {'BACKUP_ON_STARTUP': 'false'}):
            super().setUp()

    def test_override_preview_with_recovery_and_linked_assignment(self):
        self.permit('2026-10-05', hours=[2], original_day='2026-10-05', original_id='rp', manual_recoveries=['Outside school'])
        self.permit('2026-10-06', teacher='rp')
        self.assign(1).raise_for_status()
        current = self.client.get('/api/articulations').json()
        document = {'schema': 1, 'groups': [{'id': 'group-2a', 'class': '2A', 'name': 'Group', 'start': '2026-10-12', 'end': None}], 'scopes': []}
        request = {'document': document, 'revision': current['revision']}
        articulation_preview = self.client.post('/api/articulations/preview', json=request)
        articulation_preview.raise_for_status()
        self.client.post('/api/articulations', json={**request, 'token': articulation_preview.json()['token'], 'confirm': True}).raise_for_status()
        before = self.client.get('/api/export').json()
        viewed = self.client.get('/api/orari', params={'day': '2026-10-12'}).json()
        cells = overrides.cells(viewed['dataset'], 'rp')
        cells['lun|1'] = {'classes': ['2A'], 'room': None, 'site': 'centrale', 'special': '', 'activities': [], 'activityLabels': []}
        draft = dict(teacher='rp', start='2026-10-12', end=None, cells=cells, basis=viewed['basis'])
        preview = self.client.post('/api/orari/preview', json=draft)
        preview.raise_for_status()
        self.assertTrue(any(day['issues'] for day in preview.json()['days']))
        self.client.post('/api/orari/override', json={**draft, 'token': preview.json()['token']}).raise_for_status()
        after = self.client.get('/api/export').json()
        self.assertEqual(before['manualRecoveries'], after['manualRecoveries'])
        self.assertEqual(before['asg'], after['asg'])
        self.assertEqual(before['articulations'], after['articulations'])
        self.assertEqual(self.client.post('/api/orari/override', json={**draft, 'token': preview.json()['token']}).status_code, 409)
