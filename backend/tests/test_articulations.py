import copy
import unittest

from backend import articulations, timetables
from backend.domain import normalize_dataset, rows, eligibility, auto_availability, candidates, validate_assignment
from backend.storage import EMPTY


class ArticulationsTest(unittest.TestCase):
    def fixture(self):
        return {'schema': 1, 'groups': [
            {'id': 'fr', 'class': '1CE', 'name': 'francese', 'start': '2026-11-06', 'end': None},
            {'id': 'de', 'class': '1CE', 'name': 'tedesco', 'start': '2026-11-06', 'end': None},
        ], 'scopes': [{'class': '1CE', 'slot': 'teacher|mar|7', 'groups': ['de'],
                      'start': '2026-11-06', 'end': None, 'basis': {'classes': ['1CE']}}]}

    def test_dated_groups_and_scopes(self):
        doc = self.fixture()
        self.assertEqual(articulations.validate(doc), doc)
        self.assertEqual(articulations.on_day(doc, '2026-11-05'), {'groups': [], 'scopes': []})
        self.assertEqual(len(articulations.on_day(doc, '2026-11-06')['groups']), 2)

    def test_effective_timetable_changes_at_group_boundary(self):
        ds = {'teachers': {}, 'lessons': {}, 'classes': [], 'warnings': []}
        history = timetables.baseline(ds)
        history['_articulations'] = self.fixture()
        resolve = timetables.resolver(history)
        self.assertFalse(resolve('2026-11-05')['articulations']['groups'])
        self.assertEqual(len(resolve('2026-11-06')['articulations']['groups']), 2)
        self.assertEqual(len(resolve('2026-11-06')['articulations']['conflicts']), 1)

    def test_invalid_reference_and_overlap_rejected(self):
        for mutation in ('reference', 'overlap', 'period'):
            doc = copy.deepcopy(self.fixture())
            if mutation == 'reference': doc['scopes'][0]['groups'] = ['missing']
            if mutation == 'overlap': doc['scopes'].append(copy.deepcopy(doc['scopes'][0]))
            if mutation == 'period': doc['groups'][1]['start'] = '2026-11-07'
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                articulations.validate(doc)

    def test_basis_changes_are_reported_not_applied(self):
        doc = self.fixture()
        ds = {'lessons': {'teacher|mar|7': {'classes': ['1CE']}}}
        self.assertEqual(len(articulations.resolve(doc, ds, '2026-11-06')['scopes']), 1)
        ds['lessons']['teacher|mar|7']['classes'] = ['2CE']
        result = articulations.resolve(doc, ds, '2026-11-06')
        self.assertEqual(result['scopes'], [])
        self.assertEqual(len(result['conflicts']), 1)
        self.assertIsNone(articulations.lesson_scope({'articulations': result}, 'teacher|mar|7', '1CE'))
        self.assertEqual(doc['scopes'][0]['groups'], ['de'])

    def test_replacement_inherits_scoped_lesson(self):
        doc = self.fixture()
        ds = {'teachers': {'teacher': {'coveredBy': 'replacement'}, 'replacement': {}},
              'lessons': {'replacement|mar|7': {'classes': ['1CE']}}}
        result = articulations.resolve(doc, ds, '2026-11-10')
        self.assertEqual(articulations.lesson_scope({'articulations': result}, 'replacement|mar|7', '1CE'), {'de'})
        self.assertEqual(result['conflicts'], [])

    def test_moved_scoped_lesson_requires_review_at_destination(self):
        doc = self.fixture()
        original = {'classes': ['1CE']}
        doc['scopes'][0]['basis'] = original
        moved = {'teachers': {'teacher': {}}, 'lessons': {'teacher|mer|2': original}}
        patch = {'before': {'mar|7': original, 'mer|2': None}, 'after': {'mar|7': None, 'mer|2': original}, 'conflicts': []}
        overrides = {'records': [{'teacher': 'teacher', 'start': '2026-11-06', 'end': None, 'reset': False, 'groups': [patch]}]}
        result = articulations.resolve(doc, moved, '2026-11-10', overrides)
        self.assertIsNone(articulations.lesson_scope({'articulations': result}, 'teacher|mer|2', '1CE'))
        self.assertEqual({c['slot'] for c in result['conflicts']}, {'teacher|mar|7', 'teacher|mer|2'})

    def test_remaining_scope_for_group_and_whole_class(self):
        ds = {'articulations': articulations.on_day(self.fixture(), '2026-11-06')}
        state = {'cf': {'2026-11-10': {'fr': [7]}}}
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 7, 'other|mar|7', '1CE'), {'de'})
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 7, 'teacher|mar|7', '1CE'), {'de'})
        state['cf']['2026-11-10']['de'] = [7]
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 7, 'other|mar|7', '1CE'), set())
        ds['articulations']['scopes'][0]['groups'] = None
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 7, 'teacher|mar|7', '1CE'), set())
        self.assertEqual(articulations.remaining({}, state, '2026-11-10', 7, 'x|mar|7', '2CE'), {'2CE'})

    def test_rows_for_split_and_partly_absent_whole_class(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'German'}, {'id': 'other', 'nome_originale': 'Shared'}],
               'orario': [{'docente': 'teacher', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE']},
                          {'docente': 'other', 'giorno': 'mar', 'ora': 6, 'classi': ['1CE']}]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'][0]['basis'] = copy.deepcopy(ds['lessons']['teacher|mar|7'])
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [7], 'other': [6]}}
        state['cf'] = {'2026-11-10': {'fr': [6]}}
        actual = rows(ds, state, '2026-11-10')
        self.assertEqual([(r['h'], r['label']) for r in actual], [(6, '1CE [tedesco]'), (7, '1CE [tedesco]')])

    def test_other_group_candidate_and_group_release(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'German'}, {'id': 'french', 'nome_originale': 'French'}, {'id': 'available', 'nome_originale': 'Available'}],
               'orario': [{'docente': 'teacher', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale', 'aula': 'A1'},
                          {'docente': 'french', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale', 'aula': 'A2'}]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'][0]['basis'] = copy.deepcopy(ds['lessons']['teacher|mar|7'])
        doc['scopes'].append({'class': '1CE', 'slot': 'french|mar|7', 'groups': ['fr'], 'start': '2026-11-06', 'end': None, 'basis': copy.deepcopy(ds['lessons']['french|mar|7'])})
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [7]}}
        row = rows(ds, state, '2026-11-10')[0]
        candidate = eligibility(ds, state, '2026-11-10', row, ds['teachers']['french'])
        self.assertEqual(candidate['ty'], 'CG')
        self.assertIn('francese', candidate['typeLabel'])
        self.assertIn('unisci articolazioni', candidate['typeLabel'])
        from backend.hour_types import merge_types
        policies = merge_types(ds, {})
        state['dis'] = {'2026-11-10': {'available': [7]}}
        state['disSites'] = {'2026-11-10': {'available': 'centrale'}}
        ordered = candidates(ds, state, '2026-11-10', row, policies)
        merge = next(c for c in ordered if c['id'] == 'french')
        self.assertTrue(merge['exceptional'])
        self.assertLess(ordered.index(merge), next(i for i, c in enumerate(ordered) if c['id'] == 'available'))
        with self.assertRaisesRegex(ValueError, 'conferma'):
            validate_assignment(ds, state, '2026-11-10', row['k'], 'french', policies)
        self.assertEqual(validate_assignment(ds, state, '2026-11-10', row['k'], 'french', policies, exceptional=True)['t'], 'CG')
        state['abs']['2026-11-10']['french'] = [7]
        self.assertEqual(eligibility(ds, state, '2026-11-10', row, ds['teachers']['french'])['why'], 'Assente')
        del state['abs']['2026-11-10']['french']
        state['asg'] = {'2026-11-10': {'someone|7|other': {'v': 'french', 'c': 'other', 't': 'D'}}}
        self.assertEqual(eligibility(ds, state, '2026-11-10', row, ds['teachers']['french'])['why'], 'Già assegnato in questa ora')
        state['asg'] = {}
        state['cf'] = {'2026-11-10': {'fr': [7]}}
        self.assertIn(7, auto_availability(ds, state, '2026-11-10')['french'])
        self.assertEqual(eligibility(ds, state, '2026-11-10', row, ds['teachers']['french'])['ty'], 'D')

    def test_unknown_support_is_available_with_a_warning(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'German'},
                           {'id': 'support', 'nome_originale': 'Support', 'ruolo': 'sostegno'}],
               'orario': [{'docente': i, 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale'}
                          for i in ('teacher', 'support')]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'][0]['basis'] = copy.deepcopy(ds['lessons']['teacher|mar|7'])
        doc['scopes'].append({'class': '1CE', 'slot': 'support|mar|7', 'groups': None,
                              'start': '2026-11-06', 'end': None, 'basis': copy.deepcopy(ds['lessons']['support|mar|7'])})
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [7]}}
        row = rows(ds, state, '2026-11-10')[0]
        from backend.hour_types import merge_types
        policies = merge_types(ds, {})
        policies['derived:support']['visible'] = False
        candidate = next(c for c in candidates(ds, state, '2026-11-10', row, policies) if c['id'] == 'support')
        self.assertIn('articolazione da verificare', candidate['typeLabel'])
        self.assertEqual(validate_assignment(ds, state, '2026-11-10', row['k'], 'support', policies)['t'], 'C')
        state['abs']['2026-11-10']['support'] = [7]
        self.assertEqual(eligibility(ds, state, '2026-11-10', row, ds['teachers']['support'], policies)['why'], 'Assente')

    def test_whole_class_and_unknown_scope_do_not_claim_group_compresence(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'Whole'}, {'id': 'french', 'nome_originale': 'French'}, {'id': 'german', 'nome_originale': 'German'}],
               'orario': [{'docente': 'teacher', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale'},
                          {'docente': 'french', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale'},
                          {'docente': 'german', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale'}]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'][0].update(slot='french|mar|7', groups=['fr'], basis=copy.deepcopy(ds['lessons']['french|mar|7']))
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [7]}}
        row = rows(ds, state, '2026-11-10')[0]
        self.assertEqual(set(row['groups']), {'fr', 'de'})
        self.assertIsNone(eligibility(ds, state, '2026-11-10', row, ds['teachers']['french']))
        doc['scopes'].append({'class': '1CE', 'slot': 'teacher|mar|7', 'groups': None, 'start': '2026-11-06', 'end': None, 'basis': copy.deepcopy(ds['lessons']['teacher|mar|7'])})
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        row = rows(ds, state, '2026-11-10')[0]
        self.assertTrue(row['unresolved'])
        for teacher in ('french', 'german'):
            candidate = eligibility(ds, state, '2026-11-10', row, ds['teachers'][teacher])
            self.assertEqual(candidate['ty'], 'C')
            self.assertEqual(candidate['typeLabel'], 'Compresenza')

    def test_other_class_group_names_use_same_rules(self):
        groups = [{'id': 'ae', 'class': '4AE/RIM', 'name': 'AE'}, {'id': 'rim', 'class': '4AE/RIM', 'name': 'RIM'}]
        ds = {'articulations': {'groups': groups, 'scopes': [], 'conflicts': []}}
        state = {'cf': {'2026-11-10': {'ae': [3]}}}
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 3, 'teacher|mar|3', '4AE/RIM'), {'rim'})
        state['cf']['2026-11-10']['4AE/RIM'] = [3]
        self.assertEqual(articulations.remaining(ds, state, '2026-11-10', 3, 'teacher|mar|3', '4AE/RIM'), set())

    def test_coabsent_teachers_in_same_group_share_row(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'Teacher'}, {'id': 'support', 'nome_originale': 'Support', 'ruolo': 'sostegno'}],
               'orario': [{'docente': i, 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale'} for i in ['teacher', 'support']]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'][0]['basis'] = copy.deepcopy(ds['lessons']['teacher|mar|7'])
        doc['scopes'].append({'class': '1CE', 'slot': 'support|mar|7', 'groups': ['de'], 'start': '2026-11-06', 'end': None, 'basis': copy.deepcopy(ds['lessons']['support|mar|7'])})
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [7], 'support': [7]}}
        result = rows(ds, state, '2026-11-10')
        self.assertEqual(len(result), 1)
        self.assertEqual(set(result[0]['ids']), {'teacher', 'support'})
        self.assertEqual(result[0]['label'], '1CE [tedesco]')

    def test_entry_exit_boundaries_follow_the_group(self):
        raw = {'docenti': [{'id': 'teacher', 'nome_originale': 'Teacher'}],
               'orario': [{'docente': 'teacher', 'giorno': 'mar', 'ora': h, 'classi': ['1CE'], 'sede': 'centrale'} for h in (2, 3)]}
        ds = normalize_dataset(raw)
        doc = self.fixture()
        doc['scopes'] = [{'class': '1CE', 'slot': f'teacher|mar|{h}', 'groups': ['de'], 'start': '2026-11-06', 'end': None, 'basis': copy.deepcopy(ds['lessons'][f'teacher|mar|{h}'])} for h in (2, 3)]
        ds['articulations'] = articulations.resolve(doc, ds, '2026-11-10')
        state = copy.deepcopy(EMPTY)
        state['abs'] = {'2026-11-10': {'teacher': [2, 3]}}
        first, second = rows(ds, state, '2026-11-10')
        self.assertTrue(next(c for c in candidates(ds, state, '2026-11-10', first, selected='ENTRA') if c['id'] == 'ENTRA')['enable'])
        self.assertFalse(next(c for c in candidates(ds, state, '2026-11-10', second, selected='ENTRA') if c['id'] == 'ENTRA')['enable'])
        state['asg'] = {'2026-11-10': {first['k']: validate_assignment(ds, state, '2026-11-10', first['k'], 'ENTRA')}}
        second = rows(ds, state, '2026-11-10')[0]
        self.assertTrue(next(c for c in candidates(ds, state, '2026-11-10', second, selected='ENTRA') if c['id'] == 'ENTRA')['enable'])

    def test_catalog_rejects_unknown_or_colliding_identifiers(self):
        history = {'versions': [{'dataset': {'teachers': {'teacher': {}}, 'classes': ['1CE']}}]}
        articulations.validate_catalog(self.fixture(), history)
        doc = self.fixture()
        doc['groups'][0]['id'] = '1CE'
        with self.assertRaises(ValueError):
            articulations.validate_catalog(doc, history)
        with self.assertRaises(ValueError):
            articulations.validate_catalog(self.fixture(), {'versions': [{'dataset': {'teachers': {}, 'classes': ['1CE']}}]})

    def test_entry_exit_affects_group_only(self):
        ds = {'articulations': articulations.on_day(self.fixture(), '2026-11-06')}
        state = {'asg': {'2026-11-10': {'x|7|fr': {'c': 'fr', 'v': 'ESCE'}}}}
        self.assertEqual(articulations.coverage(ds, state, '2026-11-10', 7, 'other|mar|7', '1CE'), {'de'})
        self.assertEqual(articulations.coverage(ds, state, '2026-11-10', 7, 'other|mar|7', '1CE', 'x|7|fr'), {'fr', 'de'})



if __name__ == '__main__':
    unittest.main()
