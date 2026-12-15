import copy
import unittest

from backend.publication import mark_changes


class PublicationChangesTest(unittest.TestCase):
    def snapshot(self, day='2026-12-14', room='A', period=1):
        return {'day': day, 'teachers': [{'name': 'Rossi', 'slots': [
            {'period': period, 'classe': '1A', 'room': room, 'replaced': ['Bianchi']}
        ]}]}

    def test_baseline_changes_persist_and_reset(self):
        initial = self.snapshot()
        self.assertNotIn('new', mark_changes(copy.deepcopy(initial), {})['teachers'][0]['slots'][0])
        changed = mark_changes(self.snapshot(room='B'), initial)
        self.assertTrue(changed['teachers'][0]['slots'][0]['new'])
        again = mark_changes(self.snapshot(room='B'), changed)
        self.assertTrue(again['teachers'][0]['slots'][0]['new'])
        tomorrow = mark_changes(self.snapshot(day='2026-12-15', room='B'), again)
        self.assertNotIn('new', tomorrow['teachers'][0]['slots'][0])

    def test_removal_and_addition(self):
        initial = self.snapshot()
        empty = {'day': initial['day'], 'teachers': []}
        self.assertEqual(mark_changes(empty, initial)['teachers'], [])
        self.assertTrue(mark_changes(self.snapshot(), empty)['teachers'][0]['slots'][0]['new'])

    def test_order_and_duplicate_names_do_not_change_baseline(self):
        initial = self.snapshot()
        second = copy.deepcopy(initial['teachers'][0])
        second['slots'][0]['classe'] = '2B'
        initial['teachers'].append(second)
        reordered = copy.deepcopy(initial)
        reordered['teachers'].reverse()
        result = mark_changes(reordered, initial)
        self.assertTrue(all('new' not in teacher['slots'][0] for teacher in result['teachers']))
