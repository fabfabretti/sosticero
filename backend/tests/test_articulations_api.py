import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.main import create_app
from backend.tests.client import TestClient

DAY = '2026-11-10'


class ArticulationsApiTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        with patch.dict('os.environ', {'BACKUP_ON_STARTUP': 'false'}):
            self.client = TestClient(create_app(Path(self.tmp.name) / 'test.sqlite'))
        raw = {'docenti': [{'id': 'german', 'nome_originale': 'Ferron'}, {'id': 'french', 'nome_originale': 'Gibellini'}],
               'orario': [{'docente': 'german', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale', 'aula': 'A1'},
                          {'docente': 'french', 'giorno': 'mar', 'ora': 7, 'classi': ['1CE'], 'sede': 'centrale', 'aula': 'A2'}]}
        self.raw = raw
        self.client.post('/api/timetable', json=raw).raise_for_status()

    def configure(self):
        current = self.client.get('/api/articulations').json()
        dataset = self.client.get('/api/orari', params={'day': DAY}).json()['dataset']
        doc = {'schema': 1, 'groups': [
            {'id': 'fr', 'class': '1CE', 'name': 'francese', 'start': DAY, 'end': None},
            {'id': 'de', 'class': '1CE', 'name': 'tedesco', 'start': DAY, 'end': None}], 'scopes': []}
        for teacher, group in [('german', 'de'), ('french', 'fr')]:
            slot = f'{teacher}|mar|7'
            doc['scopes'].append({'class': '1CE', 'slot': slot, 'groups': [group], 'start': DAY,
                                  'end': None, 'basis': dataset['lessons'][slot]})
        request = {'document': doc, 'revision': current['revision']}
        preview = self.client.post('/api/articulations/preview', json=request)
        preview.raise_for_status()
        saved = self.client.post('/api/articulations', json=dict(request, token=preview.json()['token'], confirm=True))
        saved.raise_for_status()
        return doc

    def test_group_absence_candidate_and_archive(self):
        doc = self.configure()
        self.client.post('/api/entries', json={'day': DAY, 'group': 'abs', 'id': 'german', 'hours': [7]}).raise_for_status()
        day = self.client.get('/api/day/' + DAY).json()
        row = day['rows'][0]
        self.assertEqual(row['label'], '1CE [tedesco]')
        candidates = self.client.get('/api/candidates', params={'day': DAY, 'key': row['k']}).json()
        self.assertEqual(next(c for c in candidates if c['id'] == 'french')['ty'], 'CG')
        assignment = {'day': DAY, 'key': row['k'], 'value': 'french'}
        self.assertEqual(self.client.post('/api/assignments', json=assignment).status_code, 422)
        self.client.post('/api/assignments', json=dict(assignment, exceptional=True)).raise_for_status()
        self.assertEqual(self.client.get('/api/day/' + DAY).json()['state']['asg'][DAY][row['k']]['c'], 'de')
        self.client.post('/api/assignments', json=dict(assignment, value=None)).raise_for_status()
        self.client.post('/api/entries', json={'day': DAY, 'group': 'cf', 'id': 'fr', 'hours': [7]}).raise_for_status()
        self.assertEqual(self.client.get('/api/day/' + DAY).json()['state']['cf'][DAY]['fr'], [7])
        archive = self.client.get('/api/export').json()
        demand = archive['statistics']['days'][DAY]['demand']
        self.assertEqual([(r['c'], r.get('label')) for r in demand.values()], [('de', '1CE [tedesco]')])
        self.assertEqual(archive['articulations'], doc)
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/export').json()['articulations'], doc)

    def test_existing_assignment_is_retained_for_review(self):
        self.client.post('/api/entries', json={'day': DAY, 'group': 'abs', 'id': 'german', 'hours': [7]}).raise_for_status()
        old_key = self.client.get('/api/day/' + DAY).json()['rows'][0]['k']
        self.client.post('/api/assignments', json={'day': DAY, 'key': old_key, 'value': 'UNCOVERED'}).raise_for_status()
        self.configure()
        result = self.client.get('/api/day/' + DAY).json()
        self.assertEqual(result['rows'][0]['label'], '1CE [tedesco]')
        self.assertIn(old_key, result['state']['asg'][DAY])
        self.assertTrue(any(i['key'] == old_key for i in result['issues']))
        archive = self.client.get('/api/export').json()
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertIn(old_key, self.client.get('/api/day/' + DAY).json()['state']['asg'][DAY])

    def test_invalid_and_legacy_archives(self):
        self.configure()
        archive = self.client.get('/api/export').json()
        invalid = copy.deepcopy(archive)
        invalid['articulations']['scopes'][0]['groups'] = ['missing']
        self.assertEqual(self.client.post('/api/import', json=invalid).status_code, 422)
        self.assertEqual(self.client.get('/api/export').json(), archive)
        legacy = copy.deepcopy(archive)
        legacy['schema'] = 14
        del legacy['articulations']
        self.client.post('/api/import', json=legacy).raise_for_status()
        self.assertEqual(self.client.get('/api/articulations').json()['document']['groups'], [])

    def test_parent_and_group_absences_are_independent(self):
        self.configure()
        for identifier, hours in [('fr', [7]), ('1CE', [6, 7])]:
            self.client.post('/api/entries', json={'day': DAY, 'group': 'cf', 'id': identifier, 'hours': hours}).raise_for_status()
        self.client.post('/api/entries', json={'day': DAY, 'group': 'cf', 'id': 'fr', 'hours': None}).raise_for_status()
        saved = self.client.get('/api/day/' + DAY).json()['state']['cf'][DAY]
        self.assertEqual(saved['1CE'], [6, 7])
        self.assertNotIn('fr', saved)

    def test_group_period_cannot_exclude_recorded_absence(self):
        self.configure()
        self.client.post('/api/entries', json={'day': DAY, 'group': 'cf', 'id': 'fr', 'hours': [7]}).raise_for_status()
        current = self.client.get('/api/articulations').json()
        doc = copy.deepcopy(current['document'])
        doc['groups'][0]['start'] = '2026-11-11'
        doc['scopes'][1]['start'] = '2026-11-11'
        result = self.client.post('/api/articulations/preview', json={'document': doc, 'revision': current['revision']})
        self.assertEqual(result.status_code, 422)
        self.assertEqual(self.client.get('/api/articulations').json()['document'], current['document'])

    def test_later_import_preserves_and_flags_changed_scope(self):
        doc = self.configure()
        self.client.post('/api/entries', json={'day': '2026-11-17', 'group': 'abs', 'id': 'german', 'hours': [7]}).raise_for_status()
        changed = copy.deepcopy(self.raw)
        changed['orario'][0]['aula'] = 'A3'
        preview = self.client.post('/api/timetable/preview', params={'effective': '2026-11-17'}, json=changed)
        preview.raise_for_status()
        result = self.client.post('/api/timetable', params={'effective': '2026-11-17', 'token': preview.json()['token'], 'confirm': 'true'}, json=changed)
        result.raise_for_status()
        data = self.client.get('/api/orari', params={'day': '2026-11-17'}).json()['dataset']['articulations']
        self.assertEqual([c['slot'] for c in data['conflicts']], ['german|mar|7'])
        self.assertEqual(self.client.get('/api/articulations').json()['document'], doc)
        archive = self.client.get('/api/export').json()
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/articulations').json()['document'], doc)

    def test_stale_preview_rejected(self):
        current = self.client.get('/api/articulations').json()
        request = {'document': copy.deepcopy(current['document']), 'revision': current['revision']}
        preview = self.client.post('/api/articulations/preview', json=request).json()
        self.client.post('/api/entries', json={'day': DAY, 'group': 'abs', 'id': 'german', 'hours': [7]}).raise_for_status()
        response = self.client.post('/api/articulations', json=dict(request, token=preview['token'], confirm=True))
        self.assertEqual(response.status_code, 409)

    def test_shared_lesson_preview_assignment_and_archive(self):
        raw = copy.deepcopy(self.raw)
        raw['docenti'].append({'id': 'sub', 'nome_originale': 'Substitute'})
        raw['orario'].append({'docente': 'sub', 'giorno': 'mer', 'ora': 1, 'classi': ['2CE'], 'sede': 'centrale'})
        next_day = '2026-11-17'
        preview = self.client.post('/api/timetable/preview', params={'effective': next_day}, json=raw).json()
        self.client.post('/api/timetable', params={'effective': next_day, 'token': preview['token'], 'confirm': 'true'}, json=raw).raise_for_status()
        current = self.client.get('/api/articulations').json()
        dataset = self.client.get('/api/orari', params={'day': next_day}).json()['dataset']
        doc = {'schema': 1, 'groups': [
            {'id': 'fr1', 'class': '1CE', 'name': 'francese', 'start': next_day, 'end': None},
            {'id': 'de1', 'class': '1CE', 'name': 'tedesco', 'start': next_day, 'end': None},
            {'id': 'fr2', 'class': '2CE', 'name': 'francese', 'start': next_day, 'end': None},
            {'id': 'de2', 'class': '2CE', 'name': 'tedesco', 'start': next_day, 'end': None}], 'scopes': []}
        for parent, teacher, group in [('1CE', 'french', 'fr1'), ('2CE', 'french', 'fr2'), ('1CE', 'german', 'de1')]:
            slot = f'{teacher}|mar|7'
            doc['scopes'].append({'class': parent, 'slot': slot, 'groups': [group], 'start': next_day,
                                  'end': None, 'basis': dataset['lessons'][slot]})
        data = {'document': doc, 'revision': current['revision']}
        impact = self.client.post('/api/articulations/preview', json=data)
        impact.raise_for_status()
        self.assertEqual(impact.json()['conflicts'], [])
        self.client.post('/api/articulations', json=dict(data, token=impact.json()['token'], confirm=True)).raise_for_status()
        self.client.post('/api/entries', json={'day': next_day, 'group': 'abs', 'id': 'french', 'hours': [7]}).raise_for_status()
        self.client.post('/api/entries', json={'day': next_day, 'group': 'dis', 'id': 'sub', 'hours': [7]}).raise_for_status()
        day = self.client.get('/api/day/' + next_day).json()
        self.assertEqual(len(day['rows']), 1)
        row = day['rows'][0]
        self.assertIn('1CE [francese]', row['label'])
        self.assertIn('2CE [francese]', row['label'])
        self.client.post('/api/assignments', json={'day': next_day, 'key': row['k'], 'value': 'sub'}).raise_for_status()
        archive = self.client.get('/api/export').json()
        self.assertEqual(len(archive['statistics']['days'][next_day]['demand']), 1)
        self.client.post('/api/import', json=archive).raise_for_status()
        self.assertEqual(self.client.get('/api/day/' + next_day).json()['rows'][0]['k'], row['k'])
