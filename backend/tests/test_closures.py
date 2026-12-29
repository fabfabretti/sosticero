import copy
import unittest

from backend import closures
from backend.domain import absences, normalize_dataset, rows
from backend.storage import EMPTY
from backend.tests.test_app import DAY, fixture
from backend.tests.test_absence_kinds import AbsenceKindsTest


class ClosuresTest(unittest.TestCase):
    def test_validate_dates_sites_and_periods(self):
        self.assertEqual(closures.validate({DAY: {'centrale': [2, 3]}}), {DAY: {'centrale': [2, 3]}})
        for value in ({'bad': {'centrale': [2]}}, {DAY: {'other': [2]}}, {DAY: {'centrale': [True]}}, {DAY: {'centrale': [2, 2]}}):
            with self.subTest(value=value), self.assertRaises(ValueError):
                closures.validate(value)

    def test_impact_distinguishes_guarded_and_other_campuses(self):
        ds = normalize_dataset(fixture())
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        key = rows(ds, state, DAY)[0]['k']
        state['asg'][DAY] = {key: {'v': 'co', 'c': '1A', 't': 'C'}}
        self.assertEqual(closures.impact(ds, state, DAY, {'succursale': [2]}), [])
        self.assertFalse(closures.impact(ds, state, DAY, {'centrale': [2]})[0]['guarded'])
        state['asg'][DAY][key]['t'] = 'PAID'
        self.assertTrue(closures.impact(ds, state, DAY, {'centrale': [2]})[0]['guarded'])
        state['asg'][DAY][key]['t'] = 'C'
        ds['lessons']['absent|lun|2']['site'] = None
        self.assertTrue(closures.impact(ds, state, DAY, {'centrale': [2]})[0]['unknown'])

    def test_continuous_absence_uses_each_period_campus(self):
        ds = normalize_dataset(fixture())
        ds['lessons']['absent|lun|3'] = dict(ds['lessons']['absent|lun|2'], site='succursale')
        ds['teachers']['absent']['continuousAbsence'] = True
        state = copy.deepcopy(EMPTY)
        state['closures'][DAY] = {'centrale': [2, 3]}
        self.assertEqual(absences(state, DAY, ds)['absent'], [3])
        state['closures'][DAY]['succursale'] = [3]
        self.assertEqual(absences(state, DAY, ds)['absent'], [])


class ClosureApiTest(AbsenceKindsTest):
    def test_closure_counts_and_archive_roundtrip(self):
        self.entry(hours=[1, 2]).raise_for_status()
        stats_url = f'/api/stats?period=custom&start={DAY}&end={DAY}'
        self.assertEqual(self.client.get(stats_url).json()['totals']['teacherHours'], 2)
        initial = self.client.get('/api/school-closures').json()
        response = self.client.post('/api/school-closures', json={'closures': {DAY: {'centrale': [2]}}, 'expected': initial['expected']})
        response.raise_for_status()
        day = self.client.get('/api/day/' + DAY).json()
        self.assertNotIn(2, day['effectiveAbsences']['absent'])
        self.assertFalse(day['rows'])
        self.assertEqual(self.client.get(stats_url).json()['totals']['teacherHours'], 1)
        archive = self.state()
        self.assertEqual(archive['closures'][DAY]['centrale'], [2])
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.state()['closures'], archive['closures'])
        response = self.client.post('/api/school-closures', json={'closures': {}, 'expected': response.json()['expected']})
        response.raise_for_status()
        self.assertIn(2, self.client.get('/api/day/' + DAY).json()['effectiveAbsences']['absent'])
        self.assertEqual(self.client.get(stats_url).json()['totals']['teacherHours'], 2)

    def test_backup_restores_closures(self):
        from pathlib import Path
        from backend import backup
        current = self.client.get('/api/school-closures').json()
        saved = self.client.post('/api/school-closures', json={'closures': {DAY: {'centrale': [2]}}, 'expected': current['expected']}).json()
        snapshot = backup.backup_database(str(self.path), str(Path(self.tmp.name) / 'backups'))
        self.client.post('/api/school-closures', json={'closures': {}, 'expected': saved['expected']}).raise_for_status()
        backup.restore_backup(str(self.path), snapshot['path'])
        self.assertEqual(self.client.get('/api/school-closures').json()['closures'], {DAY: {'centrale': [2]}})

    def test_december_partial_closure_can_be_recorded(self):
        current = self.client.get('/api/school-closures').json()
        value = {'2026-12-23': {'centrale': [5, 6, 7], 'succursale': [5, 6, 7]}}
        result = self.client.post('/api/school-closures', json={'closures': value, 'expected': current['expected']})
        result.raise_for_status()
        self.assertEqual(result.json()['closures'], value)

    def test_absence_entered_after_closure_has_no_closed_row(self):
        current = self.client.get('/api/school-closures').json()
        self.client.post('/api/school-closures', json={'closures': {DAY: {'centrale': [2]}}, 'expected': current['expected']}).raise_for_status()
        self.entry(hours=[1, 2]).raise_for_status()
        day = self.client.get('/api/day/' + DAY).json()
        self.assertIn(1, day['effectiveAbsences']['absent'])
        self.assertNotIn(2, day['effectiveAbsences']['absent'])
        self.assertFalse(day['rows'])
        response = self.client.post('/api/assignments', json={'day': DAY, 'key': 'absent|2|1A', 'value': 'co'})
        self.assertEqual(response.status_code, 422)

    def test_existing_assignment_is_freed_but_guarded_assignment_blocks(self):
        self.entry(hours=[2]).raise_for_status()
        row = self.client.get('/api/day/' + DAY).json()['rows'][0]
        assignment = {'day': DAY, 'key': row['k'], 'value': 'co'}
        self.client.post('/api/assignments', json=assignment).raise_for_status()
        initial = self.client.get('/api/school-closures').json()
        payload = {'closures': {DAY: {'centrale': [2]}}, 'expected': initial['expected']}
        response = self.client.post('/api/school-closures', json=payload)
        response.raise_for_status()
        self.assertEqual(len(response.json()['freed']), 1)
        self.assertFalse(self.state()['asg'].get(DAY))

        self.client.post('/api/school-closures', json={'closures': {}, 'expected': response.json()['expected']}).raise_for_status()
        self.client.post('/api/assignments', json={'day': DAY, 'key': row['k'], 'value': 'ENTRA'}).raise_for_status()
        payload['expected'] = self.client.get('/api/school-closures').json()['expected']
        response = self.client.post('/api/school-closures', json=payload)
        self.assertEqual(response.status_code, 409)
        self.assertIn(row['k'].split('|')[2], response.json()['detail'])
        self.assertTrue(self.state()['asg'][DAY])
        self.assertEqual(self.state()['closures'], {})

    def test_permit_balance_is_preserved_and_closure_is_available_to_register(self):
        self.permit(hours=[2]).raise_for_status()
        before = self.client.get('/api/permessi').json()
        current = self.client.get('/api/school-closures').json()
        self.client.post('/api/school-closures', json={'closures': {DAY: {'centrale': [2]}}, 'expected': current['expected']}).raise_for_status()
        after = self.client.get('/api/permessi').json()
        self.assertEqual(after['balances'], before['balances'])
        self.assertEqual(after['permessi'], before['permessi'])
        self.assertEqual(after['closures'][DAY]['centrale'], [2])
        self.assertEqual(after['dataset']['periodSites']['absent']['lun']['2'], 'centrale')

    def test_paid_assignment_must_be_freed_before_closure(self):
        self.entry(hours=[2]).raise_for_status()
        key = self.client.get('/api/day/' + DAY).json()['rows'][0]['k']
        self.client.post('/api/assignments', json={'day': DAY, 'key': key, 'value': 'blank', 'category': 'MANUAL_PAID', 'exceptional': True}).raise_for_status()
        current = self.client.get('/api/school-closures').json()
        payload = {'closures': {DAY: {'centrale': [2]}}, 'expected': current['expected']}
        self.assertEqual(self.client.post('/api/school-closures', json=payload).status_code, 409)
        self.client.post('/api/assignments', json={'day': DAY, 'key': key, 'value': None}).raise_for_status()
        self.client.post('/api/school-closures', json=payload).raise_for_status()
        self.assertFalse(self.client.get('/api/paid-availability').json()['records'])

    def test_reopening_preserves_recorded_historical_context(self):
        from backend.storage import Store
        self.entry(hours=[2]).raise_for_status()
        store = Store(str(self.path))
        with store.connect() as db:
            facts = store.read(db, 'statistics')
            facts['days'][DAY]['absences']['absent|2']['classes'] = ['OldClass']
            store.write(db, 'statistics', facts)
        initial = self.client.get('/api/school-closures').json()
        response = self.client.post('/api/school-closures', json={'closures': {DAY: {'centrale': [2]}}, 'expected': initial['expected']})
        response.raise_for_status()
        self.assertEqual(self.state()['closureContexts'][DAY]['absent|2']['classes'], ['OldClass'])
        archive = self.state()
        self.client.post('/api/import', json=archive).raise_for_status()
        self.client.post('/api/school-closures', json={'closures': {}, 'expected': response.json()['expected']}).raise_for_status()
        with store.connect() as db:
            facts = store.read(db, 'statistics')
        self.assertEqual(facts['days'][DAY]['absences']['absent|2']['classes'], ['OldClass'])
