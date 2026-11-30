import copy
import unittest

from backend import articulations, statistics, timetables
from backend.domain import normalize_dataset, rows, lesson_out, eligibility, validate_assignment
from backend.storage import EMPTY


class SharedArticulationLessonsTest(unittest.TestCase):
    def setUp(self):
        raw = {'docenti': [{'id': 'f', 'nome_originale': 'French'}, {'id': 'g', 'nome_originale': 'German'}, {'id': 's', 'nome_originale': 'Substitute'}],
               'orario': [{'docente': 'f', 'giorno': 'mar', 'ora': 4, 'classi': ['2BE'], 'sede': 'centrale'},
                          {'docente': 'g', 'giorno': 'mar', 'ora': 4, 'classi': ['2CE'], 'sede': 'centrale'}]}
        ds = normalize_dataset(raw)
        self.history = timetables.baseline(ds)
        groups = [dict(id=f'{c}-{language}', **{'class': c}, name=language, start='2026-11-01', end=None)
                  for c in ('2BE', '2CE') for language in ('francese', 'tedesco')]
        scopes = [dict(**{'class': c}, slot=slot, groups=[group], start='2026-11-01', end=None,
                       basis=copy.deepcopy(ds['lessons'][slot]))
                  for c, slot, group in [('2BE', 'f|mar|4', '2BE-francese'),
                                         ('2CE', 'f|mar|4', '2CE-francese'),
                                         ('2CE', 'g|mar|4', '2CE-tedesco')]]
        self.history['_articulations'] = dict(schema=1, groups=groups, scopes=scopes)
        self.day = '2026-11-10'

    def test_shared_lesson_is_one_coverage_commitment(self):
        ds = timetables.dataset(self.history, self.day)
        self.assertEqual(set(ds['lessons']['f|mar|4']['classes']), {'2BE', '2CE'})
        state = copy.deepcopy(EMPTY)
        state['abs'] = {self.day: {'f': [4]}}
        state['dis'] = {self.day: {'s': [4]}}
        result = rows(ds, state, self.day)
        self.assertEqual(len(result), 1)
        self.assertIn('2BE', result[0]['label'])
        self.assertIn('2CE', result[0]['label'])
        self.assertEqual(eligibility(ds, state, self.day, result[0], ds['teachers']['g'])['ty'], 'CG')
        self.assertEqual(validate_assignment(ds, state, self.day, result[0]['k'], 's')['v'], 's')
        facts = statistics.sync(ds, state, statistics.empty(), [self.day])
        self.assertEqual(len(facts['days'][self.day]['demand']), 1)
        self.assertEqual(next(iter(facts['days'][self.day]['demand'].values()))['label'], result[0]['label'])

    def test_one_absent_group_does_not_release_teacher(self):
        ds = timetables.dataset(self.history, self.day)
        state = copy.deepcopy(EMPTY)
        state['cf'] = {self.day: {'2BE-francese': [4]}}
        lesson = ds['lessons']['f|mar|4']
        self.assertFalse(lesson_out(ds, state, self.day, 'f', 4, lesson))
        state['cf'][self.day]['2CE-francese'] = [4]
        self.assertTrue(lesson_out(ds, state, self.day, 'f', 4, lesson))

    def test_changed_source_is_not_silently_reused(self):
        updated = copy.deepcopy(self.history)
        updated['versions'][0]['dataset']['lessons']['f|mar|4']['room'] = 'new room'
        ds = timetables.dataset(updated, self.day)
        self.assertIn('2CE', ds['lessons']['f|mar|4']['classes'])
        self.assertEqual(len(ds['articulations']['conflicts']), 2)
        self.assertIsNone(articulations.lesson_scope(ds, 'f|mar|4', '2CE'))
        state = copy.deepcopy(EMPTY)
        state['abs'] = {self.day: {'f': [4]}}
        state['cf'] = {self.day: {'2BE-francese': [4]}}
        self.assertFalse(lesson_out(ds, state, self.day, 'f', 4, ds['lessons']['f|mar|4']))
        self.assertTrue(any(r.get('unresolved') for r in rows(ds, state, self.day)))

    def test_entry_applies_to_both_participating_groups(self):
        ds = timetables.dataset(self.history, self.day)
        state = copy.deepcopy(EMPTY)
        state['abs'] = {self.day: {'f': [4]}}
        row = rows(ds, state, self.day)[0]
        assignment = validate_assignment(ds, state, self.day, row['k'], 'ENTRA')
        self.assertEqual(set(assignment['groups']), {'2BE-francese', '2CE-francese'})
        state['asg'] = {self.day: {row['k']: assignment}}
        self.assertEqual(rows(ds, state, self.day), [])

    def test_moved_lesson_keeps_other_class_unknown(self):
        doc = copy.deepcopy(self.history['_articulations'])
        original = copy.deepcopy(self.history['versions'][0]['dataset']['lessons']['f|mar|4'])
        ds = {'teachers': {'f': {}}, 'lessons': {'f|mer|2': original}}
        patch = {'before': {'mar|4': original, 'mer|2': None}, 'after': {'mar|4': None, 'mer|2': original}, 'conflicts': []}
        overrides = {'records': [{'teacher': 'f', 'start': '2026-11-01', 'end': None, 'reset': False, 'groups': [patch]}]}
        active = articulations.resolve(doc, ds, self.day, overrides)
        self.assertTrue(any(s['class'] == '2CE' and s['slot'] == 'f|mer|2' for s in active['conflicts']))


if __name__ == '__main__':
    unittest.main()
