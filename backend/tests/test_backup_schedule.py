from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import tempfile
import threading
import unittest
from unittest.mock import patch
from zoneinfo import ZoneInfo
from backend import backup_schedule
from backend import backup
from backend.storage import Store


class BackupScheduleTest(unittest.TestCase):
    def test_schedule_due_and_validation(self):
        now = datetime(2026, 12, 26, 12, tzinfo=ZoneInfo('Europe/Rome'))
        daily = backup_schedule.validate({'frequency': 'daily', 'time': '10:00', 'weekday': 0})
        self.assertTrue(backup_schedule.due(daily, None, now))
        self.assertFalse(backup_schedule.due(daily, now.isoformat(), now))
        self.assertFalse(backup_schedule.due({**daily, 'enabled': False}, None, now))
        self.assertEqual(backup_schedule.validate({**daily, 'enabled': False})['enabled'], False)
        later = backup_schedule.validate({'frequency': 'daily', 'time': '18:00', 'weekday': 0})
        self.assertFalse(backup_schedule.due(later, None, now, now.isoformat()))
        weekly = backup_schedule.validate({'frequency': 'weekly', 'time': '10:00', 'weekday': 5})
        self.assertTrue(backup_schedule.due(weekly, '2026-12-19T10:00:00+01:00', now))
        self.assertFalse(backup_schedule.due(weekly, '2026-12-26T10:00:00+01:00', now))
        with self.assertRaises(ValueError):
            backup_schedule.validate({'frequency': 'daily', 'time': '25:00', 'weekday': 0})

    def test_backup_runs_once_after_restart(self):
        with tempfile.TemporaryDirectory() as temporary:
            database = Path(temporary) / 'data.sqlite'
            store = Store(str(database))
            with store.connect() as db:
                store.write(db, 'backupSchedule', {'frequency': 'daily', 'time': '10:00', 'weekday': 0})
            now = datetime(2026, 12, 26, 12, tzinfo=ZoneInfo('Europe/Rome'))
            for _ in range(2):
                backup_schedule.BackupSchedule(store, database, Path(temporary) / 'backups', 10, 7).run(now)
            self.assertEqual(len(list((Path(temporary) / 'backups').glob('*.sqlite'))), 1)
            with store.connect() as db:
                self.assertEqual(store.read(db, 'backupScheduleStatus')['last_success'], now.isoformat())

    def test_disabled_schedule_does_not_disable_manual_or_safety_backup(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database = root / 'data.sqlite'
            store = Store(str(database))
            with store.connect() as db:
                store.write(db, 'backupSchedule', {'frequency': 'daily', 'time': '10:00', 'weekday': 0, 'enabled': False})
            directory = root / 'backups'
            backup_schedule.BackupSchedule(store, database, directory, 10, 7).run(datetime(2026, 12, 26, 12, tzinfo=ZoneInfo('Europe/Rome')))
            self.assertFalse(directory.exists())
            backup.backup_database(database, directory)
            self.assertEqual(len(backup.list_backups(directory)), 1)

    def test_storage_usage_and_missing_directory(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database, deployments = root / 'database', root / 'deployments'
            database.mkdir()
            deployments.mkdir()
            (database / 'backup.sqlite').write_bytes(b'database')
            snapshot = deployments / 'incoming-20261226T120000-1'
            snapshot.mkdir()
            (snapshot / 'data.tar').write_bytes(b'archive')
            result = backup.storage_usage(database, deployments)
            self.assertEqual(result['deploymentCount'], 1)
            self.assertEqual(result['totalBytes'], result['databaseBytes'] + result['deploymentBytes'])
            self.assertGreater(result['freeBytes'], 0)
            with patch('backend.backup.shutil.disk_usage', side_effect=OSError('unavailable')):
                self.assertIsNone(backup.storage_usage(database, deployments)['freeBytes'])
            self.assertIsNone(backup.storage_usage(database, root / 'missing'))
            device = database.stat().st_dev
            with patch.dict(os.environ, {'BACKUP_EXPECTED_DEVICE': f'{os.major(device)}:{os.minor(device)}'}):
                self.assertIsNotNone(backup.storage_usage(database, deployments))
            with patch.dict(os.environ, {'BACKUP_EXPECTED_DEVICE': '99999:99999'}):
                self.assertIsNone(backup.storage_usage(database, deployments))
                with self.assertRaises(OSError):
                    backup.list_backups(database)

    def test_concurrent_runs_and_failure(self):
        with tempfile.TemporaryDirectory() as temporary:
            database = Path(temporary) / 'data.sqlite'
            store = Store(str(database))
            with store.connect() as db:
                store.write(db, 'backupSchedule', {'frequency': 'daily', 'time': '10:00', 'weekday': 0})
            scheduler = backup_schedule.BackupSchedule(store, database, Path(temporary) / 'backups', 10, 7)
            now = datetime(2026, 12, 26, 12, tzinfo=ZoneInfo('Europe/Rome'))
            with patch('backend.backup_schedule.backup.backup_database', side_effect=OSError('disk unavailable')):
                scheduler.run(now)
            self.assertEqual(scheduler.state()[1]['last_error'], 'disk unavailable')
            with ThreadPoolExecutor(max_workers=4) as executor:
                list(executor.map(scheduler.run, [now] * 4))
            self.assertEqual(len(list((Path(temporary) / 'backups').glob('*.sqlite'))), 1)
            self.assertIsNone(scheduler.state()[1]['last_error'])

    def test_failed_connection_removes_partial_backup(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database = root / 'data.sqlite'
            Store(str(database))
            with patch('backend.backup.sqlite3.connect', side_effect=OSError('disk full')):
                with self.assertRaises(OSError):
                    backup.backup_database(database, root / 'backups')
            self.assertEqual(list((root / 'backups').glob('*.sqlite')), [])
            self.assertTrue(database.exists())

    def test_retention_selects_daily_weekly_monthly_points(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            names = [f'supplenze-{date}T12-00-00.sqlite' for date in ('2026-12-26', '2026-12-25', '2026-12-19', '2026-11-25', '2026-10-25')]
            for name in names:
                (root / name).write_bytes(b'backup')
            with backup.backup_lock(root):
                plan = backup.retention_plan(root, {'daily': 2, 'weekly': 2, 'monthly': 2})
            self.assertEqual([item['filename'] for item in plan['delete']], [names[-1]])
            with backup.backup_lock(root):
                plan = backup.retention_plan(root, {'daily': 0, 'weekly': 0, 'monthly': 0})
            self.assertEqual(len(plan['delete']), 4)
            self.assertNotIn(names[0], [item['filename'] for item in plan['delete']])

    def test_retention_multiple_backups_per_day_and_legacy_default(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            names = [f'supplenze-2026-12-{day}T{hour}-00-00.sqlite' for day in ('26', '25', '24') for hour in ('12', '11', '10')]
            for name in names:
                (root / name).write_bytes(b'backup')
            policy = {'daily': 2, 'weekly': 0, 'monthly': 0}
            deleted = lambda p: {item['filename'] for item in backup.retention_plan(root, p)['delete']}
            self.assertEqual(deleted({**policy, 'perDay': 2}), {names[2], names[5], *names[6:]})
            self.assertEqual(deleted(policy), {names[1], names[2], names[4], names[5], *names[6:]})
            with self.assertRaises(ValueError):
                backup.retention_plan(root, {**policy, 'perDay': 0})

    def test_backup_creation_waits_for_retention_lock(self):
        with tempfile.TemporaryDirectory() as temporary, ThreadPoolExecutor(max_workers=1) as executor:
            root = Path(temporary)
            database = root / 'data.sqlite'
            Store(str(database))
            started = threading.Event()
            def create():
                started.set()
                return backup.backup_database(database, root / 'backups')
            with backup.backup_lock(root / 'backups'):
                future = executor.submit(create)
                self.assertTrue(started.wait(1))
                with self.assertRaises(TimeoutError):
                    future.result(timeout=.1)
            self.assertTrue(Path(future.result(timeout=3)['path']).is_file())


if __name__ == '__main__':
    unittest.main()
