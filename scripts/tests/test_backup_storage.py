import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('backup_storage', ROOT / 'scripts/backup-storage.py')
storage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(storage)


class BackupStorageTest(unittest.TestCase):
    def test_copy_verify_and_refuse_overwrite(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            data, snapshots, destination = root / 'data', root / 'snapshots', root / 'backups'
            (data / 'backups').mkdir(parents=True)
            (data / 'backups' / 'school.sqlite').write_bytes(b'database')
            (snapshots / 'incoming-test').mkdir(parents=True)
            (snapshots / 'incoming-test' / 'data.tar').write_bytes(b'archive')
            destination.mkdir()
            storage.migrate(data, snapshots, destination)
            self.assertEqual((destination / 'database/school.sqlite').read_bytes(), b'database')
            self.assertEqual((destination / 'deployments/incoming-test/data.tar').read_bytes(), b'archive')
            self.assertTrue((data / 'backups/school.sqlite').exists())
            self.assertTrue((snapshots / 'incoming-test/data.tar').exists())
            with self.assertRaises(ValueError):
                storage.migrate(data, snapshots, destination)

    def test_refuse_overlapping_and_linked_data(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            data, snapshots = root / 'data', root / 'snapshots'
            (data / 'backups').mkdir(parents=True)
            snapshots.mkdir()
            with self.assertRaises(ValueError):
                storage.migrate(data, snapshots, data / 'backups')
            destination = root / 'destination'
            destination.mkdir()
            (data / 'backups/link').symlink_to(root)
            with self.assertRaises(ValueError):
                storage.migrate(data, snapshots, destination)
            self.assertTrue((data / 'backups/link').is_symlink())

    def test_bad_copy_is_reported_and_original_survives(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'data/backups').mkdir(parents=True)
            original = root / 'data/backups/school.sqlite'
            original.write_bytes(b'original')
            (root / 'snapshots').mkdir()
            (root / 'destination').mkdir()
            copytree = storage.shutil.copytree

            def corrupt(source, target, **kwargs):
                result = copytree(source, target, **kwargs)
                (Path(target) / 'school.sqlite').write_bytes(b'corrupt')
                return result

            with patch.object(storage.shutil, 'copytree', side_effect=corrupt):
                with self.assertRaises(ValueError):
                    storage.migrate(root / 'data', root / 'snapshots', root / 'destination')
            self.assertEqual(original.read_bytes(), b'original')


if __name__ == '__main__':
    unittest.main()
