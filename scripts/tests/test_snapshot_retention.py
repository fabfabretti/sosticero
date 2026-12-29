from datetime import datetime, timedelta, timezone
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('snapshot_retention', ROOT / 'scripts/snapshot-retention.py')
retention = importlib.util.module_from_spec(spec)
spec.loader.exec_module(retention)


def archive(path, valid=True):
    checksums = {}
    with tarfile.open(path / 'data.tar', 'w') as bundle:
        for name in ('supplenze.sqlite', 'auth.sqlite', '.sosticero-production'):
            data = name.encode()
            member = tarfile.TarInfo('data/' + name)
            member.size = len(data)
            bundle.addfile(member, io.BytesIO(data))
            checksums[member.name] = hashlib.sha256(data).hexdigest()
    checksums['archive_sha256'] = hashlib.sha256((path / 'data.tar').read_bytes()).hexdigest() if valid else 'wrong'
    (path / 'checksums.json').write_text(json.dumps(checksums))
    (path / '.env').touch()
    (path / 'compose.yaml').touch()


class SnapshotRetentionTest(unittest.TestCase):
    def test_retention_and_unrecognized_entries(self):
        now = datetime(2026, 12, 26, 12, tzinfo=timezone.utc)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)

            def snapshot(date, suffix, valid=True):
                path = root / ('incoming-' + date.strftime('%Y%m%dT%H%M%S') + '-' + str(suffix))
                path.mkdir()
                archive(path, valid)
                return path.name

            recent = snapshot(now - timedelta(days=1), 1)
            recent2 = snapshot(now - timedelta(days=6), 2)
            day = snapshot(now - timedelta(days=7), 3)
            duplicate = snapshot(now - timedelta(days=7, hours=1), 4)
            weekly = snapshot(now - timedelta(days=30), 5)
            monthly = snapshot(now - timedelta(days=90), 6)
            future = snapshot(now + timedelta(days=1), 7)
            invalid = snapshot(now - timedelta(days=20), 8, valid=False)
            (root / 'special').mkdir()
            (root / 'incoming-20261001T120000-9').mkdir()
            result = retention.inventory(root, now)
            by_name = {item['name']: item for item in result['snapshots']}
            self.assertTrue(all(by_name[name]['retain'] for name in (recent, recent2, day, weekly, monthly)))
            self.assertFalse(by_name[duplicate]['retain'])
            self.assertEqual(result['reclaimable_bytes'], by_name[duplicate]['allocated_bytes'])
            self.assertEqual(set(result['protected']), {future, invalid, 'special', 'incoming-20261001T120000-9'})

    def test_always_keeps_two_oldest_available(self):
        now = datetime(2026, 12, 26, tzinfo=timezone.utc)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for hour in (1, 2):
                path = root / f'incoming-20260101T0{hour}0000-{hour}'
                path.mkdir()
                archive(path)
            self.assertTrue(all(item['retain'] for item in retention.inventory(root, now)['snapshots']))

    def test_weekly_and_monthly_buckets_and_bad_manifest(self):
        now = datetime(2026, 12, 26, 12, tzinfo=timezone.utc)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ('incoming-20261225T120000-6', 'incoming-20261224T120000-7',
                         'incoming-20261118T120000-1', 'incoming-20261119T120000-2',
                         'incoming-20260820T120000-3', 'incoming-20260821T120000-4',
                         'incoming-20260901T120000-5'):
                path = root / name
                path.mkdir()
                archive(path)
            (root / 'incoming-20260901T120000-5' / 'checksums.json').write_text('{}')
            result = retention.inventory(root, now)
            decisions = {item['name']: item['retain'] for item in result['snapshots']}
            self.assertTrue(decisions['incoming-20261119T120000-2'])
            self.assertFalse(decisions['incoming-20261118T120000-1'])
            self.assertTrue(decisions['incoming-20260821T120000-4'])
            self.assertFalse(decisions['incoming-20260820T120000-3'])
            self.assertIn('incoming-20260901T120000-5', result['protected'])

    def test_prune_requires_deployment_lock(self):
        now = datetime.now(timezone.utc)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            snapshots = root / 'snapshots'
            snapshots.mkdir()
            dates = [now - timedelta(days=1), now - timedelta(days=2),
                     datetime(now.year - 2, 1, 20, tzinfo=timezone.utc),
                     datetime(now.year - 2, 1, 21, tzinfo=timezone.utc)]
            for index, date in enumerate(dates):
                path = snapshots / ('incoming-' + date.strftime('%Y%m%dT%H%M%S') + '-' + str(index))
                path.mkdir()
                archive(path)
            script = str(ROOT / 'scripts/snapshot-retention.py')
            unlocked = subprocess.run([sys.executable, script, str(snapshots), '--prune'], cwd=root, capture_output=True)
            self.assertNotEqual(unlocked.returncode, 0)
            self.assertEqual(len(list(snapshots.iterdir())), 4)
            locked = subprocess.run(['bash', '-c', 'exec 9>.deploy.lock; flock -x 9; exec "$1" "$2" "$3" --prune',
                                     'test', sys.executable, script, str(snapshots)], cwd=root, capture_output=True)
            self.assertEqual(locked.returncode, 0, locked.stderr.decode())
            self.assertEqual(len(list(snapshots.iterdir())), 3)

    def test_prune_reports_failure_without_removing_other_snapshots(self):
        now = datetime.now(timezone.utc)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            dates = [now - timedelta(days=1), now - timedelta(days=2),
                     datetime(now.year - 2, 1, 20, tzinfo=timezone.utc),
                     datetime(now.year - 2, 1, 21, tzinfo=timezone.utc)]
            for index, date in enumerate(dates):
                path = root / ('incoming-' + date.strftime('%Y%m%dT%H%M%S') + '-' + str(index))
                path.mkdir(); archive(path)
            result = retention.inventory(root, now)
            with patch.object(retention.shutil, 'rmtree', side_effect=OSError('disk error')):
                with self.assertRaises(OSError):
                    retention.prune(root, result)
            self.assertEqual(len(list(root.iterdir())), 4)


if __name__ == '__main__':
    unittest.main()
