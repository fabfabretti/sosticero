import copy
from pathlib import Path
from backend import backup, recovery
from backend.tests.test_recovery import RecoveryTest


class ManualRecoveryTest(RecoveryTest):
    def test_manual_recovery_lifecycle_and_import(self):
        day = '2026-10-05'
        self.permit(day, hours=[2], original_day=day, original_id='rp', manual_recoveries=['Attività svolta'])
        entry = self.register()['recoveries'][day]['rp']
        self.assertEqual((entry['remaining'], entry['manualRecoveries']), (0, ['Attività svolta']))
        self.assertNotEqual(self.assign(1).status_code, 200)
        archive = self.client.get('/api/export').json()
        bad = copy.deepcopy(archive)
        bad['manualRecoveries']['missing'] = ['invalid']
        self.assertNotEqual(self.client.post('/api/import', json=bad).status_code, 200)
        self.assertEqual(self.client.get('/api/export').json()['manualRecoveries'], archive['manualRecoveries'])
        self.client.post('/api/import', json=archive).raise_for_status()
        saved = backup.backup_database(str(self.path), str(Path(self.tmp.name) / 'backups'))
        backup.restore_backup(str(self.path), saved['path'])
        self.assertEqual(self.register()['recoveries'][day]['rp']['manualRecoveries'], ['Attività svolta'])
        self.permit(day, original_day=day, original_id='rp', manual_recoveries=[])
        self.assertEqual(self.register()['recoveries'][day]['rp']['remaining'], 1)
        self.assign(1).raise_for_status()
        self.assertNotEqual(self.client.post('/api/permessi', json=dict(day=day, id='rp', hours=[2], original_day=day, original_id='rp', manual_recoveries=['too many'])).status_code, 200)
        self.assertEqual(self.register()['recoveries'][day]['rp']['manualRecoveries'], [])

    def test_existing_assignment_blocks_stale_manual_recovery(self):
        day = '2026-10-05'
        before = self.register()
        token = before['concurrency']['records'][f'permessi|{day}|rp']
        self.assign(1).raise_for_status()
        result = self.client.post('/api/permessi', json=dict(day=day, id='rp', hours=[2], original_day=day, original_id='rp', expected={f'permessi|{day}|rp': token}, manual_recoveries=['Manual']))
        self.assertIn(result.status_code, (409, 422))
        self.assertEqual(self.register()['recoveries'][day]['rp']['manualRecoveries'], [])

    def test_legacy_and_invalid_manual_recovery_archives(self):
        archive = self.client.get('/api/export').json()
        archive.pop('manualRecoveries')
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['manualRecoveries'], {})
        pid = self.register()['recoveries']['2026-10-05']['rp']['id']
        for notes in (['a', 'b'], [''], [123]):
            bad = copy.deepcopy(archive)
            bad['manualRecoveries'] = {pid: notes}
            self.assertEqual(self.client.post('/api/import', json=bad).status_code, 422)

    def test_expired_manual_recovery_reduces_expired_balance(self):
        day = '2026-10-05'
        self.permit(day, original_day=day, original_id='rp', manual_recoveries=['Recovered outside school'])
        summaries, balances = recovery.summary(self.client.get('/api/export').json(), '2027-01-01')
        self.assertEqual(summaries[day]['rp']['remaining'], 0)
        self.assertEqual(balances['rp']['expired'], 0)
