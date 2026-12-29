from contextlib import closing, redirect_stdout
import importlib.util
import io
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from backend.admin_upgrade import upgrade
from backend import backup
from backend.auth import Identities
from backend.main import create_app
from backend.storage import Store

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('installation_data', ROOT / 'scripts/installation-data.py')
installation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installation)
storage_spec = importlib.util.spec_from_file_location('backup_storage', ROOT / 'scripts/backup-storage.py')
backup_storage = importlib.util.module_from_spec(storage_spec)
storage_spec.loader.exec_module(backup_storage)


class RestoreCompatibilityTest(unittest.TestCase):
    def test_migrated_database_backup_remains_listable_and_restorable(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            data, snapshots, destination = root / 'data', root / 'snapshots', root / 'backup-root'
            data.mkdir(); snapshots.mkdir(); destination.mkdir()
            database = data / 'supplenze.sqlite'
            store = Store(str(database))
            with store.connect() as db:
                store.write(db, 'record', {'value': 42})
            saved = backup.backup_database(database, data / 'backups')
            with store.connect() as db:
                store.write(db, 'record', {'value': 99})
            backup_storage.migrate(data, snapshots, destination)
            listed = backup.list_backups(destination / 'database')
            self.assertEqual([entry['filename'] for entry in listed], [saved['filename']])
            backup.restore_backup(database, destination / 'database' / saved['filename'])
            with store.connect() as db:
                self.assertEqual(store.read(db, 'record'), {'value': 42})
            self.assertTrue((data / 'backups' / saved['filename']).exists())

    def test_legacy_and_new_snapshot_with_current_storage_and_identity_upgrade(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            data = root / 'source'
            data.mkdir()
            (data / '.sosticero-production').touch()
            (data / 'backups').mkdir()
            (data / 'backups' / 'historical.sqlite').write_bytes(b'old backup')
            with closing(sqlite3.connect(data / 'supplenze.sqlite')) as db, db:
                db.execute('CREATE TABLE documents (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
                db.execute('INSERT INTO documents VALUES (?,?)', ('legacyRecord', json.dumps({'value': 42})))
            with closing(sqlite3.connect(data / 'auth.sqlite')) as db, db:
                db.execute('CREATE TABLE accounts(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,name TEXT NOT NULL,campus TEXT NOT NULL,password TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1)')
                for campus in ('centrale', 'succursale'):
                    db.execute('INSERT INTO accounts VALUES (?,?,?,?,?,1)', (campus, campus, campus.title(), campus, 'hash'))
            for name, exclude in (('legacy', False), ('current', True)):
                installation.pack(data, root / name, exclude_backups=exclude)
                restored = root / (name + '-restored')
                installation.restore(root / name, restored)
                store = Store(str(restored / 'supplenze.sqlite'))
                with store.connect() as db:
                    self.assertEqual(store.read(db, 'legacyRecord'), {'value': 42})
                with redirect_stdout(io.StringIO()):
                    upgrade(restored / 'auth.sqlite')
                Identities(restored / 'auth.sqlite').require_admin()
                self.assertEqual((restored / 'backups').exists(), not exclude)
                testing = root / (name + '-testing')
                testing.mkdir()
                for database in ('supplenze.sqlite', 'auth.sqlite'):
                    with closing(sqlite3.connect(restored / database)) as source, closing(sqlite3.connect(testing / database)) as destination:
                        source.backup(destination)
                app = create_app(testing / 'supplenze.sqlite')
                app.state.identities.require_admin()
                with Store(str(testing / 'supplenze.sqlite')).connect() as db:
                    self.assertEqual(store.read(db, 'legacyRecord'), {'value': 42})


if __name__ == '__main__':
    unittest.main()
