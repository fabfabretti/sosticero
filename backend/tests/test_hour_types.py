from backend.tests.timetable_helpers import import_version
import copy
import tempfile
import unittest
from pathlib import Path
from backend.tests.client import TestClient
from backend.main import create_app
from backend.domain import normalize_dataset, candidates, rows, validate_assignment
from backend.hour_types import activity_label, merge_types, pot_family, validate_types
from backend.storage import EMPTY
from backend.tests.test_app import fixture, DAY


class HourTypesTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'app.sqlite'
        self.client = TestClient(create_app(self.path))
        self.raw = fixture()
        for code in ('GM', 'PE', 'RIT', 'CPO'):
            self.raw['docenti'].append(dict(id=code))
            self.raw['orario'].append(dict(docente=code, giorno='lun', ora=2, classi=[], attivita_originale=code))
        self.assertEqual(self.client.post('/api/timetable', json=self.raw).status_code, 200)
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='absent', hours=[2]))
        self.key = 'absent|2|1A'

    def inventory(self):
        return self.client.get('/api/hour-types').json()['types']

    def set_type(self, key, **changes):
        p = self.inventory()[key]
        payload = {k: p[k] for k in ('available', 'visible', 'school')}
        return self.client.post('/api/hour-types', json=dict(id=key, **(payload | changes)))

    def choices(self):
        r = self.client.get('/api/candidates', params=dict(day=DAY, key=self.key))
        self.assertEqual(r.status_code, 200, r.text)
        return {c['id']: c for c in r.json()}

    def assign(self, who, exceptional=False):
        return self.client.post('/api/assignments', json=dict(day=DAY, key=self.key, value=who, exceptional=exceptional))

    def test_occupied_confirmation_status_lifecycle(self):
        self.set_type('code:PE', available=False, visible=True, school=True).raise_for_status()
        self.assign('PE', exceptional=True).raise_for_status()
        body = dict(day=DAY, key=self.key)
        view = self.client.get('/api/day/' + DAY).json()
        self.assertFalse(view['confirmationStates'][self.key])
        ref = f'asg|{DAY}|{self.key}'
        stale = {ref: view['concurrency']['records'][ref]}
        self.client.post('/api/assignments', json={**body, 'communicated': True}).raise_for_status()
        self.assertEqual(self.client.post('/api/assignments', json={**body, 'accepted': True, 'expected': stale}).status_code, 409)
        self.client.post('/api/assignments', json={**body, 'accepted': True}).raise_for_status()
        before = self.client.get('/api/export').json()['asg'][DAY][self.key]
        response = self.assign('PE', exceptional=True)
        self.assertEqual(response.status_code, 200, (response.text, before))
        saved = self.client.get('/api/export').json()['asg'][DAY][self.key]
        self.assertTrue(saved['exceptional'] and saved['communicated'] and saved['accepted'])
        archive = self.client.get('/api/export').json()
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertTrue(self.client.get('/api/export').json()['asg'][DAY][self.key]['accepted'])
        self.client.post('/api/assignments', json={**body, 'value': None}).raise_for_status()
        self.assign('PE', exceptional=True).raise_for_status()
        saved = self.client.get('/api/export').json()['asg'][DAY][self.key]
        self.assertNotIn('accepted', saved)
        self.assertNotIn('communicated', saved)

    def test_refusing_occupied_assignment_records_history_and_releases_row(self):
        self.set_type('code:PE', available=False, visible=True, school=True).raise_for_status()
        self.assign('PE', exceptional=True).raise_for_status()
        ref = f'asg|{DAY}|{self.key}'
        stale = {ref: self.client.get('/api/day/' + DAY).json()['concurrency']['records'][ref]}
        self.client.post('/api/assignments', json=dict(day=DAY, key=self.key, communicated=True)).raise_for_status()
        self.assertEqual(self.client.post('/api/assignments', json=dict(day=DAY, key=self.key, refused=True, expected=stale)).status_code, 409)
        self.client.post('/api/assignments', json=dict(day=DAY, key=self.key, refused=True)).raise_for_status()
        archive = self.client.get('/api/export').json()
        self.assertNotIn(self.key, archive['asg'][DAY])
        self.assertEqual(archive['substitutionRefusals'][DAY][self.key][0]['teacher'], 'PE')
        self.assertEqual(self.client.post('/api/assignments', json=dict(day=DAY, key=self.key, refused=True)).status_code, 422)

    def test_explicit_pot_family_policy(self):
        inventory = self.client.get('/api/hour-types').json()
        rules = inventory['types']
        self.assertTrue(pot_family('POT', rules))
        self.assertFalse(pot_family('CPO', rules))
        self.assertEqual(self.set_type('code:CPO', potFamily=True).status_code, 200)
        stale = dict(id='code:CPO', expected=inventory['versions']['code:CPO'], available=False, visible=False, school=None, potFamily=False)
        self.assertEqual(self.client.post('/api/hour-types', json=stale).status_code, 409)
        rules = self.inventory()
        self.assertEqual(activity_label('CPO', rules), 'POT/CPO')
        self.assertFalse(rules['code:CPO']['available'])
        self.assertEqual(self.set_type('code:CPO', potFamily='yes').status_code, 422)
        self.assertEqual(self.set_type('derived:itp', potFamily=True).status_code, 422)
        self.assertEqual(self.set_type('code:CPO', potFamily=False).status_code, 200)
        self.assertEqual(activity_label('CPO', self.inventory()), 'CPO')

    def test_create_hour_code_and_add_to_pot_family(self):
        self.assertEqual(self.client.post('/api/hour-types', json=dict(id='code:HELP', create=True)).status_code, 200)
        rule = self.inventory()['code:HELP']
        self.assertFalse(rule['available'])
        self.assertFalse(rule['visible'])
        self.assertEqual(self.client.post('/api/hour-types', json=dict(id='code:HELP', create=True)).status_code, 409)
        self.assertEqual(self.client.post('/api/hour-types', json=dict(id='code:bad code', create=True)).status_code, 422)
        self.set_type('code:HELP', potFamily=True).raise_for_status()
        self.assertEqual(activity_label('HELP', self.inventory()), 'POT/HELP')

    def test_existing_coverage_row_survives_family_change(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['absent|lun|2']['activities'] = ['CPO']
        ds['lessons']['absent|lun|2']['special'] = ''
        ds['_hourTypes'] = {'code:CPO': {'potFamily': False}}
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        self.assertIn(self.key, [r['k'] for r in rows(ds, state, DAY)])
        state['asg'][DAY] = {self.key: dict(v='pot', t='POT', c='1A')}
        ds['_hourTypes']['code:CPO']['potFamily'] = True
        self.assertIn(self.key, [r['k'] for r in rows(ds, state, DAY)])
        del state['asg'][DAY][self.key]
        self.assertNotIn(self.key, [r['k'] for r in rows(ds, state, DAY)])

    def test_saved_coverage_does_not_restore_another_teachers_pot_row(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['CPO|lun|2'].update(classes=['1A'], activities=['CPO'], site='centrale')
        ds['_hourTypes'] = {'code:CPO': {'potFamily': True}}
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2], 'CPO': [2]}
        state['asg'][DAY] = {self.key: dict(v='co', t='C', c='1A')}
        matching = [r for r in rows(ds, state, DAY) if r['h'] == 2 and r['c'] == '1A']
        self.assertEqual([r['k'] for r in matching], [self.key])
        self.assertNotIn('CPO', matching[0]['ids'])

    def test_existing_assignment_keeps_key_when_another_absence_joins_row(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['CPO|lun|2'].update(classes=['1A'], activities=['CPO'], site='centrale')
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2], 'CPO': [2]}
        state['asg'][DAY] = {self.key: dict(v='co', t='C', c='1A')}
        row = next(r for r in rows(ds, state, DAY) if r['h'] == 2 and r['c'] == '1A')
        self.assertEqual(row['k'], self.key)
        self.assertEqual(set(row['ids']), {'absent', 'CPO'})

    def test_mixed_family_activity_warns_and_requires_confirmation(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['CPO|lun|2'].update(activities=['CPO', 'UTC'], site='centrale')
        rules = merge_types(ds, {})
        rules['code:CPO'].update(potFamily=True, available=True, visible=True, school=True)
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        row = rows(ds, state, DAY)[0]
        candidate = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}['CPO']
        self.assertEqual(candidate['ty'], 'activity:CPO')
        self.assertIn('POT/CPO', candidate['typeLabel'])
        self.assertIn('⚠ Attività: UTC', candidate['typeLabel'])
        self.assertIn('Occupato: UTC', candidate['warnings'])
        self.assertNotIn('⚠', candidate['displayKind'])
        self.assertTrue(candidate['exceptional'])
        with self.assertRaises(ValueError):
            validate_assignment(ds, state, DAY, row['k'], 'CPO', rules)
        self.assertEqual(validate_assignment(ds, state, DAY, row['k'], 'CPO', rules, exceptional=True)['t'], 'activity:CPO')

    def test_activity_code_cannot_collide_with_paid_substitution(self):
        from backend.statistics import coverage_category
        ds = normalize_dataset(self.raw)
        ds['lessons']['CPO|lun|2'].update(activities=['PAID'], site='centrale')
        rules = merge_types(ds, {})
        rules['code:PAID'].update(potFamily=True, available=True, visible=True, school=True)
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        row = rows(ds, state, DAY)[0]
        candidate = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}['CPO']
        self.assertEqual(candidate['ty'], 'activity:PAID')
        self.assertEqual(candidate['typeLabel'], 'POT/PAID')
        assignment = validate_assignment(ds, state, DAY, row['k'], 'CPO', rules)
        self.assertEqual(assignment['t'], 'activity:PAID')
        self.assertEqual(coverage_category(assignment), 'activity:PAID')
        self.assertEqual(coverage_category({'t': 'PAID'}), 'PAID')

    def test_inventory_defaults_aliases_and_restart(self):
        types = self.inventory()
        self.assertEqual(types['code:GM']['school'], False)
        self.assertIsNone(types['code:PE']['school'])
        self.assertFalse(types['derived:itp']['available'])
        self.assertTrue(types['derived:itp']['visible'])
        self.set_type('code:PE', available=True, visible=True, school=True)
        updated = self.inventory()
        import_version(self.client, self.raw)
        self.assertEqual(updated, self.inventory())
        other = TestClient(create_app(self.path))
        self.assertEqual(updated, other.get('/api/hour-types').json()['types'])
        raw = copy.deepcopy(self.raw)
        raw['orario'][4]['attivita_originale'] = 'U.T.C'
        raw['orario'][4]['attivita_riconosciute'] = ['UTC']
        raw['orario'][0]['attivita_originale'] = '1A A16C'
        raw['orario'][0]['aula'] = 'A16C'
        ds = normalize_dataset(raw)
        self.assertEqual(ds['lessons']['absent|lun|2']['activities'], [])
        self.assertEqual(ds['lessons']['utc|lun|2']['activities'], ['UTC'])
        self.assertIn('U.T.C', ds['lessons']['utc|lun|2']['activityLabels'])
        self.assertNotEqual('derived:lesson', 'code:LESSON')
        legacy = {'lessons': {'x': {'special': 'UTC'}}}
        self.assertIn('code:UTC', merge_types(legacy, {}))

    def test_all_policy_combinations_and_available_school_independence(self):
        for visible in (False, True):
            for available in (False, True):
                self.set_type('code:PE', visible=visible, available=available, school=True)
                cs = self.choices()
                self.assertEqual('PE' in cs, visible)
                if visible:
                    self.assertEqual(cs['PE']['exceptional'], not available)
        before = self.choices()
        self.set_type('code:PE', school=False)
        self.assertEqual(before, self.choices())
        self.assertNotIn('GM', before)
        self.assertFalse(before['co']['exceptional'])
        self.assertTrue(before['support']['exceptional'])
        self.set_type('derived:itp', visible=False)
        self.assertNotIn('co', self.choices())
        self.assertEqual(self.assign('co', True).status_code, 422)

    def test_exception_hard_blocks_and_stale_policy(self):
        self.assertEqual(self.assign('co').status_code, 200)
        record = self.client.get('/api/export').json()['asg'][DAY][self.key]
        self.assertFalse(record.get('exceptional', False))
        self.set_type('derived:itp', visible=False)
        self.assertEqual(self.client.get('/api/export').json()['asg'][DAY][self.key], record)
        self.set_type('derived:itp', visible=True)
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='co', hours=[2]))
        self.assertEqual(self.assign('co', True).status_code, 422)
        self.set_type('code:PE', available=True, visible=True)
        self.assertFalse(self.choices()['PE']['exceptional'])
        self.set_type('code:PE', available=False)
        self.assertEqual(self.assign('PE').status_code, 422)
        self.client.post('/api/entries', json=dict(day=DAY, group='dis', id='PE', hours=[2]))
        self.assertFalse(self.choices()['PE']['exceptional'])

    def test_curricular_teacher_covers_absent_itp_in_same_class(self):
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='absent', hours=[]))
        self.client.post('/api/entries', json=dict(day=DAY, group='abs', id='co', hours=[2]))
        self.key = 'co|2|1A'
        candidate = self.choices()['absent']
        self.assertEqual(candidate['ty'], 'C')
        self.assertEqual(candidate['typeLabel'], 'Compresenza')
        self.assertFalse(candidate['exceptional'])
        self.assertEqual(self.assign('absent').status_code, 200)

    def test_same_class_in_different_rooms_is_not_coteaching(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['absent|lun|2']['room'] = 'A4C'
        ds['lessons']['co|lun|2']['room'] = 'A18C'
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        row = rows(ds, state, DAY)[0]
        rules = merge_types(ds, {})
        for role in ('ITP', 'curricolare', 'sostegno'):
            with self.subTest(role=role):
                ds['teachers']['co']['role'] = role
                cs = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}
                self.assertTrue('co' not in cs or cs['co']['ty'] != 'C')

    def test_support_already_in_class_is_ordinary_cover(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['support|lun|2']['classes'] = ['1A']
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        row = rows(ds, state, DAY)[0]
        rules = merge_types(ds, {})
        rules['derived:support']['visible'] = False
        cs = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}
        self.assertEqual(cs['support']['ty'], 'C')
        self.assertEqual(cs['support']['typeLabel'], 'Compresenza sostegno')
        self.assertFalse(cs['support']['exceptional'])
        self.assertEqual(validate_assignment(ds, state, DAY, row['k'], 'support', rules)['t'], 'C')
        rules['derived:co-support']['visible'] = False
        self.assertNotIn('support', {c['id'] for c in candidates(ds, state, DAY, row, rules)})
        rules['derived:co-support']['visible'] = True
        ds['lessons']['support|lun|2']['classes'] = ['2A']
        self.assertNotIn('support', {c['id'] for c in candidates(ds, state, DAY, row, rules)})

    def test_multi_code_and_class_out_precedence(self):
        ds = normalize_dataset(self.raw)
        ds['lessons']['PE|lun|2']['activities'] = ['PE', 'GM']
        rules = merge_types(ds, {})
        rules['code:PE'].update(available=True, visible=True)
        state = copy.deepcopy(EMPTY)
        state['abs'][DAY] = {'absent': [2]}
        row = rows(ds, state, DAY)[0]
        self.assertNotIn('PE', [c['id'] for c in candidates(ds, state, DAY, row, rules)])
        rules['code:GM']['visible'] = True
        self.assertNotIn('PE', {c['id'] for c in candidates(ds, state, DAY, row, rules)})
        rules['code:GM']['school'] = True
        rules['code:PE']['school'] = True
        cs = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}
        self.assertTrue(cs['PE']['exceptional'])
        self.assertIn('GM', cs['PE']['typeLabel'])
        state['cf'][DAY] = {'2A': [2]}
        cs = {c['id']: c for c in candidates(ds, state, DAY, row, rules)}
        self.assertEqual(cs['support']['ty'], 'D')
        self.assertFalse(cs['support']['exceptional'])
        ds['teachers']['PE']['retired'] = True
        with self.assertRaises(ValueError):
            validate_assignment(ds, state, DAY, row['k'], 'PE', rules, True)

    def test_atomic_archive_legacy_and_backup(self):
        self.set_type('code:PE', available=True, visible=True, school=True, potFamily=True)
        self.assign('co', True)
        archive = self.client.get('/api/export').json()
        self.set_type('code:PE', available=False)
        legacy = copy.deepcopy(archive)
        del legacy['hourTypes']
        self.assertEqual(self.client.post('/api/import', json=legacy).status_code, 200)
        self.assertFalse(self.inventory()['code:PE']['available'])
        self.assertEqual(self.client.post('/api/import', json=archive).status_code, 200)
        self.assertEqual(self.inventory(), archive['hourTypes'])
        self.assertTrue(self.inventory()['code:PE']['potFamily'])
        bad = copy.deepcopy(archive)
        bad['hourTypes']['code:PE']['available'] = 'yes'
        self.assertEqual(self.client.post('/api/import', json=bad).status_code, 422)
        bad = copy.deepcopy(archive)
        bad['hourTypes']['code:PE']['potFamily'] = 'yes'
        self.assertEqual(self.client.post('/api/import', json=bad).status_code, 422)
        self.assertEqual(self.inventory(), archive['hourTypes'])
        legacy_rules = copy.deepcopy(archive)
        for rule in legacy_rules['hourTypes'].values():
            rule.pop('potFamily', None)
        self.client.post('/api/import', json=legacy_rules).raise_for_status()
        self.assertFalse(pot_family('PE', self.inventory()))
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json(), archive)
        self.assertEqual(self.set_type('code:PE', available='yes').status_code, 422)
        self.assertEqual(self.inventory(), archive['hourTypes'])
        snap = self.client.post('/api/backups').json()
        self.set_type('code:PE', visible=False)
        self.assertEqual(self.client.post('/api/backups/restore', json=dict(filename=snap['filename'], confirm=True)).status_code, 200)
        self.assertEqual(self.client.get('/api/export').json(), archive)

    def test_api_order_and_cdc_target(self):
        self.set_type('code:PE', available=True, visible=True, school=True)
        cs = list(self.choices().values())
        ids = [c['id'] for c in cs]
        self.assertEqual(ids[-1], 'UNCOVERED')
        self.assertLess(ids.index('co'), ids.index('ENTRA'))
        self.assertLess(ids.index('ENTRA'), ids.index('dis'))
        self.assertEqual(self.choices()['PE']['tier'], 7)
        self.assertFalse(self.choices()['PE']['sameCdc'])


    def test_staf_emergency_policy_uses_existing_configuration(self):
        raw = fixture()
        raw['docenti'].append(dict(id='staff', nome_originale='Staff'))
        raw['orario'].append(dict(docente='staff', giorno='lun', ora=2, classi=[], sede='centrale', attivita_originale='STAF'))
        import_version(self.client, raw, '2026-10-19').raise_for_status()
        self.set_type('code:STAF', available=False, visible=True, school=True).raise_for_status()
        day = '2026-10-19'
        self.client.post('/api/entries', json=dict(day=day, group='abs', id='absent', hours=[2])).raise_for_status()
        cs = self.client.get('/api/candidates', params=dict(day=day,key=self.key)).json()
        self.assertTrue(next(c for c in cs if c['id']=='staff')['exceptional'])
        self.assertEqual(self.client.post('/api/assignments',json=dict(day=day,key=self.key,value='staff')).status_code,422)
        self.client.post('/api/assignments',json=dict(day=day,key=self.key,value='staff',exceptional=True)).raise_for_status()
        report = self.client.get('/api/stats/availability',params=dict(date=day,campus='total')).json()
        self.assertFalse(any(t['id']=='staff' for cell in report['cells'] for t in cell['available']))
        self.set_type('code:STAF',available=True).raise_for_status()
        cs = self.client.get('/api/candidates', params=dict(day=day,key=self.key)).json()
        self.assertFalse(next(c for c in cs if c['id']=='staff')['exceptional'])
