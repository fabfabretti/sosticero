import copy
from concurrent.futures import ThreadPoolExecutor
from backend.tests.test_recovery import RecoveryTest, DAY
from backend.tests.auth_client import AuthenticatedClient
from backend import paid, timetables
from backend.domain import normalize_dataset
from backend.storage import EMPTY
from backend.tests.test_recovery import fixture


class PaidTest(RecoveryTest):
    def test_accepted_candidate_totals_ignore_unaccepted_without_changing_report(self):
        state = {'asg': {'2026-01-01': {'a': dict(v='rp', t='PAID', accepted=True), 'b': dict(v='rp', t='PAID'), 'c': dict(v='rp', t='PAID', accepted=False)}, '2027-01-01': {'d': dict(v='rp', t='PAID', accepted=True)}}}
        self.assertEqual(paid.accepted_totals(state)['rp'], 2)
        self.assertEqual(paid.totals(state)['rp'], 4)

    def declare(self, teacher='rp', hours=None, weekday=0, expected=None):
        data = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        ref = f'paidAvailability|{weekday}|{teacher}'
        return self.client.post('/api/paid-availability', json=dict(weekday=weekday, id=teacher, hours=hours if hours is not None else [1, 4, 6, 7], expected=expected or {ref: data['concurrency']['records'].get(ref, 'absent')}))

    def choice(self, category, h=1, teacher='rp'):
        return self.client.post('/api/assignments', json=dict(day=DAY, key=f'absent|{h}|1A', value=teacher, category=category))

    def test_communication_and_acceptance_roundtrip(self):
        self.declare().raise_for_status()
        self.choice('PAID').raise_for_status()
        for value in (True, False, True):
            for field in ('communicated', 'accepted'):
                self.client.post('/api/assignments', json=dict(day=DAY, key='absent|1|1A', **{field: value})).raise_for_status()
            self.choice('PAID').raise_for_status()
            archive = self.client.get('/api/export').json()
            self.client.post('/api/import', json=archive).raise_for_status()
            assignment = self.client.get('/api/export').json()['asg'][DAY]['absent|1|1A']
            for field in ('communicated', 'accepted'):
                self.assertIs(assignment[field], value)
                self.assertIs(assignment['notified'], value)
                broken = copy.deepcopy(archive)
                broken['asg'][DAY]['absent|1|1A'][field] = 'yes'
                self.assertEqual(self.client.post('/api/import', json=broken).status_code, 422)
                other = AuthenticatedClient(self.client.app, campus='succursale')
                self.assertEqual(other.post('/api/assignments', json=dict(day=DAY, key='absent|1|1A', **{field: False})).status_code, 403)

    def test_declarations_and_concurrency(self):
        self.declare().raise_for_status()
        self.assertEqual(self.declare(hours=[1], expected={'paidAvailability|0|rp': 'absent'}).status_code, 409)
        for hours in ([1, 1], [True], [8]):
            self.assertEqual(self.declare(hours=hours).status_code, 422)
        self.assertEqual(self.declare(weekday=5).status_code, 422)
        data = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        cell = next(c for c in data['cells'] if c['weekday'] == 0 and c['hour'] == 1)
        self.assertEqual(cell['teachers'][0]['sites'], ['centrale'])

    def test_explicit_choice_switch_notification_and_roundtrip(self):
        self.declare().raise_for_status()
        self.assertEqual({c['ty'] for c in self.cs(1) if c['id'] == 'rp'}, {'RP', 'PAID'})
        self.choice('PAID').raise_for_status()
        self.assertEqual(self.register()['recoveries']['2026-10-05']['rp']['remaining'], 1)
        self.client.post('/api/assignments', json=dict(day=DAY, key='absent|1|1A', notified=True)).raise_for_status()
        self.choice('PAID').raise_for_status()
        archive = self.client.get('/api/export').json()
        a = archive['asg'][DAY]['absent|1|1A']
        self.assertTrue(a['notified']); self.assertEqual(a['assignedBy']['username'], 'test-centrale')
        self.client.post('/api/import', json=archive).raise_for_status()
        self.choice('RP').raise_for_status()
        self.assertEqual(self.register()['recoveries']['2026-10-05']['rp']['remaining'], 0)
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {})
        self.choice('PAID').raise_for_status()
        a = self.client.get('/api/export').json()['asg'][DAY]['absent|1|1A']
        self.assertFalse(a['notified']); self.assertNotIn('permitId', a)
        self.assertEqual(self.register()['recoveries']['2026-10-05']['rp']['remaining'], 1)
        self.declare(hours=[]).raise_for_status()
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {'rp': 1})
        self.assertEqual(self.choice('PAID', h=4).status_code, 422)
        self.client.post('/api/assignments', json=dict(day=DAY, key='absent|1|1A')).raise_for_status()
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {})

    def test_permission_and_malformed_import(self):
        self.declare().raise_for_status(); self.choice('PAID').raise_for_status()
        other = AuthenticatedClient(self.client.app, campus='succursale')
        self.assertEqual(other.post('/api/assignments', json=dict(day=DAY, key='absent|1|1A', notified=True)).status_code, 403)
        archive = self.client.get('/api/export').json()
        for field, value in [('notified', 'yes'), ('assignedBy', 'fake'), ('paidContext', {})]:
            broken = copy.deepcopy(archive); broken['asg'][DAY]['absent|1|1A'][field] = value
            self.assertEqual(self.client.post('/api/import', json=broken).status_code, 422)
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {'rp': 1})

    def test_legacy_creator_migration_is_idempotent(self):
        declarations = {'0': {'rp': [1, 4]}}
        self.assertTrue(paid.migrate(declarations))
        self.assertEqual(declarations['0']['rp']['1'], {'createdBy':None, 'createdFrom':'centrale'})
        self.assertFalse(paid.migrate(declarations))

    def test_startup_migration_preserves_operational_state(self):
        from backend.storage import Store
        from backend.main import create_app
        store = Store(self.path)
        with store.connect() as db:
            state = store.read(db, 'state')
            state['paidAvailability'] = {'0': {'rp': [1, 4]}}
            store.write(db, 'state', state)
        create_app(self.path)
        with store.connect() as db:
            migrated = store.read(db, 'state')
        self.assertEqual({k:v for k,v in migrated.items() if k != 'paidAvailability'}, {k:v for k,v in state.items() if k != 'paidAvailability'})
        self.assertEqual(migrated['paidAvailability']['0']['rp'], {str(h): {'createdBy':None, 'createdFrom':{'id':None,'username':'','name':'Autore non disponibile'}} for h in (1,4)})
        create_app(self.path)
        with store.connect() as db:
            self.assertEqual(store.read(db, 'state'), migrated)

    def test_availability_authorship_per_slot_and_roundtrip(self):
        self.declare(hours=[1]).raise_for_status()
        other = AuthenticatedClient(self.client.app, campus='succursale')
        report = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        ref = 'paidAvailability|0|rp'
        other.post('/api/paid-availability', json=dict(weekday=0, id='rp', hours=[1, 4], createdFrom='centrale', expected={ref:report['concurrency']['records'][ref]})).raise_for_status()
        archive = self.client.get('/api/export').json()
        records = archive['paidAvailability']['0']['rp']
        self.assertEqual(records['1']['createdFrom']['username'], 'test-centrale')
        self.assertEqual(records['4']['createdFrom']['username'], 'test-succursale')
        self.assertNotEqual(records['1']['createdBy'], records['4']['createdBy'])
        self.client.post('/api/import', json=archive).raise_for_status()
        report = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        self.assertEqual(next(c for c in report['cells'] if c['weekday']==0 and c['hour']==4)['teachers'][0]['addedBy']['username'], 'test-succursale')
        self.declare(hours=[4]).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['paidAvailability']['0']['rp'], {'4':records['4']})
        refreshed = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        other.post('/api/paid-availability', json=dict(weekday=0, id='rp', hours=[1,4], expected={ref:refreshed['concurrency']['records'][ref]})).raise_for_status()
        current = self.client.get('/api/export').json()['paidAvailability']['0']['rp']
        self.assertEqual(current['1'], records['4'])
        self.assertEqual(current['4'], records['4'])
        broken = copy.deepcopy(archive); broken['paidAvailability']['0']['rp']['1']['createdFrom'] = 'fake'
        self.assertEqual(self.client.post('/api/import', json=broken).status_code, 422)
        legacy = copy.deepcopy(archive); legacy['schema']=7; legacy['teacherNameOverrides']={'schema':1,'teachers':{}}; legacy['paidAvailability']={'0':{'rp':[1,4]}}
        self.client.post('/api/import', json=legacy).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['paidAvailability']['0']['rp'], {str(h): {'createdBy':None, 'createdFrom':{'id':None,'username':'','name':'Autore non disponibile'}} for h in (1,4)})

    def test_paid_cannot_bypass_absence_or_occupied_hour(self):
        self.declare(hours=[1, 2]).raise_for_status()
        self.assertEqual(self.choice('PAID', h=2).status_code, 422)
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='rp', hours=[1])).raise_for_status()
        self.assertEqual(self.choice('PAID').status_code, 422)
        stats = self.client.get('/api/stats/availability', params={'date': DAY}).json()
        cell = next(c for c in stats['cells'] if c['weekday'] == 0 and c['hour'] == 1)
        self.assertIn('rp', [t['id'] for t in cell['paid']])

    def test_occupied_paid_override_requires_confirmation_and_survives_roundtrip(self):
        self.declare(hours=[2]).raise_for_status()
        candidate = next(c for c in self.cs(2) if c['id'] == 'rp' and c['ty'] == 'PAID')
        self.assertFalse(candidate['why'])
        self.assertTrue(candidate['exceptional'])
        self.assertIn('⚠ Attività', candidate['typeLabel'])
        self.assertEqual(candidate['tier'], 8)
        available = self.client.get('/api/availability', params=dict(day=DAY, hour=2, campus='centrale')).json()
        self.assertTrue(any(c['id'] == 'rp' and c['ty'] == 'PAID' and c['exceptional'] for c in available))
        self.assertEqual(self.choice('PAID', h=2).status_code, 422)
        body = dict(day=DAY, key='absent|2|1A', value='rp', category='PAID', exceptional=True)
        self.client.post('/api/assignments', json=body).raise_for_status()
        self.assertFalse(self.client.get('/api/day/' + DAY).json()['issues'])
        archive = self.client.get('/api/export').json()
        saved = archive['asg'][DAY]['absent|2|1A']
        self.assertTrue(saved['exceptional'])
        self.assertEqual(saved['t'], 'PAID')
        self.assertEqual(self.register()['recoveries']['2026-10-05']['rp']['remaining'], 1)
        self.client.post('/api/import', json=archive).raise_for_status()
        self.choice('PAID', h=2).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['asg'][DAY]['absent|2|1A'], saved)
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='rp', hours=[2])).raise_for_status()
        self.assertEqual(self.client.post('/api/assignments', json=body).status_code, 422)

    def test_paid_override_keeps_double_booking_and_undeclared_hours_blocked(self):
        ds = normalize_dataset(fixture())
        state = copy.deepcopy(EMPTY)
        state['paidAvailability'] = {'0': {'rp': [2]}}
        paid.migrate(state['paidAvailability'])
        state['asg'] = {DAY: {'other|2|2A': dict(v='rp', t='PAID', c='2A')}}
        self.assertEqual(paid.slot(ds, state, DAY, 2, 'rp', exceptional=True)['why'], 'Già assegnato in questa ora')
        self.assertEqual(paid.slot(ds, state, DAY, 3, 'rp', exceptional=True)['why'], 'Disponibilità a pagamento non dichiarata')
        state['asg'] = {}
        ds['lessons'].pop('rp|lun|2')
        ds['receptions'] = [dict(teacher='rp', day='lun', hour=2, site='centrale')]
        self.assertFalse(paid.slot(ds, state, DAY, 2, 'rp', exceptional=True)['exceptional'])
        ds['studentGroups'] = [dict(teacher='rp', day='lun', hour=2, start=DAY, end=None, site='centrale')]
        self.assertTrue(paid.slot(ds, state, DAY, 2, 'rp', exceptional=True)['exceptional'])
        c = paid.candidate(ds, state, DAY, dict(h=2, sede='centrale', ids=['absent'], k='absent|2|1A'), ds['teachers']['rp'])
        self.assertIn('A ricevimento', c['typeLabel'])
        self.assertTrue(c['exceptional'])
        ds['lessons']['rp|lun|2'] = dict(classes=[], site='centrale', activities=['CSS'], disabled=False)
        c = paid.candidate(ds, state, DAY, dict(h=2, sede='centrale', ids=['absent'], k='absent|2|1A'), ds['teachers']['rp'])
        self.assertIn('⚠ Attività: CSS', c['typeLabel'])
        self.assertIn('Occupato: CSS', c['warnings'])
        self.assertIn('A ricevimento', c['warnings'])
        self.assertIn('⚠ A ricevimento', c['typeLabel'])

    def test_paid_reception_is_warned_and_remains_assignable(self):
        from backend.tests.test_receptions import spreadsheet
        self.declare(hours=[4]).raise_for_status()
        body = dict(file=spreadsheet(), effective=DAY, choices={})
        preview = self.client.post('/api/receptions/preview', json=body).json()
        self.client.post('/api/receptions', json=dict(body, token=preview['token'], confirm=True)).raise_for_status()
        candidate = next(c for c in self.cs(4) if c['id'] == 'rp' and c['ty'] == 'PAID')
        self.assertFalse(candidate['exceptional'])
        self.assertIn('A ricevimento', candidate['typeLabel'])
        available = self.client.get('/api/availability', params=dict(day=DAY, hour=4, campus='centrale')).json()
        self.assertTrue(any(c['id'] == 'rp' and c['ty'] == 'PAID' and 'A ricevimento' in c['typeLabel'] for c in available))
        self.choice('PAID', h=4).raise_for_status()
        self.assertFalse(self.client.get('/api/day/' + DAY).json()['issues'])
        self.choice('PAID', h=4).raise_for_status()
        self.assertNotIn('exceptional', self.client.get('/api/export').json()['asg'][DAY]['absent|4|1A'])

    def test_free_day_unknown_campus_and_travel(self):
        ds = normalize_dataset(fixture()); state = copy.deepcopy(EMPTY)
        state['paidAvailability'] = {'0': {'rp': [1, 4, 7]}, '1': {'rp': [1]}}
        paid.migrate(state['paidAvailability'])
        self.assertEqual(paid.slot(ds, state, '2026-10-13', 1, 'rp')['sites'], ['centrale', 'succursale'])
        self.assertEqual(paid.slot(ds, state, DAY, 4, 'rp')['sites'], ['centrale'])
        for l in ds['lessons'].values():
            l['site'] = None
        info = paid.slot(ds, state, DAY, 1, 'rp')
        self.assertEqual(info['sites'], ['centrale', 'succursale']); self.assertTrue(info['uncertain'])

    def test_shared_edit_and_versioned_report(self):
        from backend.tests.timetable_helpers import import_version
        other = AuthenticatedClient(self.client.app, campus='succursale')
        other.post('/api/paid-availability', json=dict(weekday=0, id='rp', hours=[1], expected={'paidAvailability|0|rp': 'absent'})).raise_for_status()
        self.declare(weekday=2, hours=[1]).raise_for_status()
        changed = copy.deepcopy(self.raw)
        changed['orario'].append(dict(docente='rp', giorno='mer', ora=2, classi=['2A'], sede='succursale', attivita_originale=''))
        import_version(self.client, changed, effective='2026-10-14').raise_for_status()
        data = self.client.get('/api/paid-availability', params={'day': DAY}).json()
        monday = next(c for c in data['cells'] if c['weekday'] == 0 and c['hour'] == 1)
        wednesday = next(c for c in data['cells'] if c['weekday'] == 2 and c['hour'] == 1)
        self.assertEqual(monday['teachers'][0]['sites'], ['centrale'])
        self.assertEqual(wednesday['teachers'][0]['sites'], ['succursale'])

    def test_fair_order_future_booking_and_concurrent_booking(self):
        self.declare().raise_for_status(); self.declare(teacher='bottom').raise_for_status()
        future = '2026-10-19'
        self.client.post('/api/entries', json=dict(day=future, group='abs', id='absent', hours=[1])).raise_for_status()
        self.client.post('/api/assignments', json=dict(day=future, key='absent|1|1A', value='bottom', category='PAID')).raise_for_status()
        self.assertEqual([c['id'] for c in self.cs(1) if c['ty'] == 'PAID'], ['bottom', 'rp'])
        self.client.post('/api/assignments', json=dict(day=future, key='absent|1|1A', accepted=True)).raise_for_status()
        self.assertEqual([c['id'] for c in self.cs(1) if c['ty'] == 'PAID'], ['rp', 'bottom'])
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: self.choice('PAID').status_code, range(2)))
        self.assertIn(200, results)
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {'rp': 1, 'bottom': 1})
        opts = self.client.get('/api/availability', params=dict(day=DAY, hour=4, campus='all')).json()
        self.assertIn('PAID', [c['ty'] for c in opts])

    def test_failed_recovery_switch_legacy_and_stable_history(self):
        self.declare().raise_for_status()
        self.assign(1).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['asg'][DAY]['absent|1|1A']['t'], 'RP')
        self.choice('PAID', h=4).raise_for_status()
        before = self.client.get('/api/export').json()
        self.assertEqual(self.choice('RP', h=4).status_code, 422)
        self.assertEqual(self.client.get('/api/export').json()['asg'], before['asg'])
        old = copy.deepcopy(before); old.pop('paidAvailability')
        old['asg'][DAY].pop('absent|4|1A'); old.pop('statistics')
        self.client.post('/api/import', json=old).raise_for_status()
        self.assertEqual(self.client.get('/api/paid-availability').json()['declarations'], {})

    def test_paid_report_receptions_and_retired_history(self):
        ds = normalize_dataset(fixture()); history = timetables.baseline(ds)
        state = copy.deepcopy(EMPTY); state['paidAvailability'] = {'0': {'rp': [1, 4]}}
        paid.migrate(state['paidAvailability'])
        ds['receptions'] = [dict(teacher='rp', day='lun', hour=4, site='centrale')]
        self.assertTrue(paid.slot(ds, state, DAY, 4, 'rp')['reception'])
        self.assertFalse(paid.slot(ds, state, DAY, 4, 'rp')['why'])
        ds['teachers']['rp']['retired'] = True
        self.assertEqual(paid.slot(ds, state, DAY, 1, 'rp')['sites'], [])

    def test_two_rows_cannot_book_teacher_in_same_hour(self):
        self.declare(hours=[1]).raise_for_status()
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='bottom', hours=[1, 2])).raise_for_status()
        changed = copy.deepcopy(self.raw)
        changed['orario'].append(dict(docente='bottom', giorno='lun', ora=1, classi=['3A'], sede='centrale', attivita_originale=''))
        from backend.tests.timetable_helpers import import_version
        import_version(self.client, changed).raise_for_status()
        def assign(key):
            client = TestClient(self.client.app)
            return client.post('/api/assignments', json=dict(day=DAY, key=key, value='rp', category='PAID')).status_code
        from backend.tests.client import TestClient
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(assign, ['absent|1|1A', 'bottom|1|3A']))
        self.assertEqual(sorted(results), [200, 422])
        self.assertEqual(self.client.get('/api/paid-availability').json()['totals'], {'rp': 1})

    def test_paid_authors_display_current_name_without_changing_saved_authorship(self):
        self.declare().raise_for_status()
        self.choice('PAID').raise_for_status()
        before=self.client.get('/api/export').json()
        other=AuthenticatedClient(self.client.app,campus='succursale')
        self.client.app.state.identities.change('test-centrale','name','Fabiola Fabretti')
        report=other.get('/api/paid-availability',params={'day':DAY}).json()
        authors=[t['addedBy'] for cell in report['cells'] for t in cell['teachers']]
        self.assertTrue(authors)
        self.assertTrue(all(a['name']=='Fabiola Fabretti' for a in authors))
        self.assertEqual(report['records'][0]['assignedBy']['name'],'Fabiola Fabretti')
        after=self.client.get('/api/export').json()
        self.assertEqual(before['paidAvailability'],after['paidAvailability'])
        self.assertEqual(before['asg'],after['asg'])
