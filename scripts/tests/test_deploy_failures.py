"""Exercise the actual remote shell with fake Docker and a disposable installation."""
from contextlib import closing
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('prepare_source', ROOT / 'scripts/prepare-source.py')
prepare = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prepare)


class DeploymentFailureTest(unittest.TestCase):
    def exercise(self, failure):
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            repo = base / 'repo'
            for name in ('backend', 'frontend', 'scripts'):
                (repo / name).mkdir(parents=True)
            (repo / 'Dockerfile').write_text('FROM python:3.12-slim')
            (repo / '.dockerignore').write_text('data')
            shutil.copyfile(ROOT / 'compose.server.yaml', repo / 'compose.server.yaml')
            shutil.copyfile(ROOT / 'scripts/installation-data.py', repo / 'scripts/installation-data.py')
            shutil.copyfile(ROOT / 'scripts/snapshot-retention.py', repo / 'scripts/snapshot-retention.py')
            shutil.copyfile(ROOT / 'scripts/backup-storage.py', repo / 'scripts/backup-storage.py')
            if failure == 'migration':
                (repo / 'scripts/backup-storage.py').write_text("raise SystemExit('simulated migration failure')\n")
            with patch.object(prepare, 'ROOT', repo):
                manifest = prepare.prepare(base / 'package')
            stage = base / 'incoming-test'
            shutil.copytree(base / 'package', stage)
            shutil.copyfile(ROOT / 'compose.server.yaml', base / 'compose.yaml')
            if failure in ('migration', 'migration-success'):
                (base / 'compose.yaml').write_bytes(subprocess.check_output(['git', 'show', 'HEAD:compose.server.yaml'], cwd=ROOT))
            device = base.stat().st_dev
            expected_device = '99999:99999' if failure == 'mount' else f'{os.major(device)}:{os.minor(device)}'
            (base / '.env').write_text(f'LOCAL_UID=1000\nLOCAL_GID=1000\nSOSTICERO_IMAGE=old\nSOSTICERO_BACKUP_DEVICE={expected_device}\n')
            if failure not in ('migration', 'migration-success', 'missing'):
                (base / 'backups/database').mkdir(parents=True)
                (base / 'backups/deployments').mkdir()
                (base / 'backups').chmod(0o755 if failure == 'permissions' else 0o700)
            if failure in ('readiness', 'successful-retention'):
                from scripts.tests.test_snapshot_retention import archive
                from datetime import datetime, timezone
                for day in (1, 2):
                    snapshot = base / f'backups/deployments/incoming-2000010{day}T120000-{day}'
                    snapshot.mkdir()
                    archive(snapshot)
                recent = base / ('backups/deployments/incoming-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S') + '-3')
                recent.mkdir()
                archive(recent)
            data = base / 'data'
            data.mkdir()
            (data / '.sosticero-production').touch()
            for name in ('supplenze.sqlite', 'auth.sqlite'):
                with closing(sqlite3.connect(data / name)) as db, db:
                    db.execute('CREATE TABLE record(value TEXT)')
            if failure == 'backup':
                (data / 'auth.sqlite').unlink()
            before = {p.name: p.read_bytes() for p in data.iterdir()}
            tools = base / 'bin'
            tools.mkdir()
            docker = tools / 'docker'
            docker.write_text('#!' + sys.executable + '\n' + r'''
import json,os,sys
from pathlib import Path
base=Path(os.environ['TEST_BASE']); args=sys.argv[1:]
with (base/'calls').open('a') as log: log.write(json.dumps(args)+'\n')
if args[:2]==['ps','-aq']: print('old-container')
elif args[0]=='inspect':
    if '--format' in args: print('sha256:new' if (base/'recreated').exists() else 'sha256:old')
    else: print(json.dumps([{'Config':{'Labels':{'com.docker.compose.service':'sosticero'}},'Mounts':[
        {'Destination':'/data','Source':str(base/'data'),'RW':True},
        {'Destination':'/backups/database','Source':str(base/'backups/database'),'RW':True},
        {'Destination':'/backups/deployments','Source':str(base/'backups/deployments'),'RW':False}]}]))
elif args[0]=='build':
    if os.environ['FAIL']=='build': sys.exit(1)
elif args[:2]==['image','inspect']: print('sha256:new')
elif args[0]=='run':
    if args[-1].endswith('sosticero-release.json'): print(json.dumps({'snapshot':os.environ['SNAPSHOT']}))
    else: print('HTML')
elif args[0]=='compose':
    if 'up' in args: (base/'recreated').touch()
    if 'config' in args and '--format' in args:
        print(json.dumps({'services':{'sosticero':{'volumes':[
            {'type':'bind','target':'/backups/database','source':str(base/'backups/database')},
            {'type':'bind','target':'/backups/deployments','source':str(base/'backups/deployments')}]}}}))
    if 'run' in args:
        assert sys.stdin.read() == '', 'One-off containers must not consume the remote deployment script'
    if 'ps' in args:
        if '-q' in args or '-aq' in args: print('old-container')
''')
            docker.chmod(0o755)
            copier = tools / 'cp'
            copier.write_text('#!' + sys.executable + '\n' + r'''
import os,sys
if os.environ['FAIL']=='metadata' and sys.argv[1:3]==['.env','compose.yaml']:
    sys.exit(1)
os.execv('/usr/bin/cp',['cp']+sys.argv[1:])
''')
            copier.chmod(0o755)
            blocks = re.findall(r"<<'REMOTE'\n(.*?)\nREMOTE", (ROOT / 'scripts/deploy.sh').read_text(), re.S)
            script = blocks[1].replace('/home/pietroa/server/fabs/containers/sosticero', str(base))
            script = re.sub(r'python3 - "\$snapshot" "\$html_hash" <<\'PY\'\n.*?\nPY',
                            'false' if failure == 'readiness' else 'true', script, flags=re.S)
            result = subprocess.run(['bash', '-s', '--', 'incoming-test', manifest['source_snapshot']],
                                    input=script, text=True, capture_output=True,
                                    env={**os.environ, 'PATH': str(tools)+':'+os.environ['PATH'],
                                         'TEST_BASE': str(base), 'SNAPSHOT': manifest['source_snapshot'], 'FAIL': failure})
            if failure in ('migration-success', 'successful-retention'):
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                if failure == 'migration-success':
                    self.assertTrue((base / 'backups/deployments/incoming-test/data.tar').is_file())
                    self.assertTrue((base / 'snapshots/incoming-test/data.tar').is_file())
            else:
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
            if failure == 'readiness':
                self.assertTrue((base / 'backups/deployments/incoming-20000101T120000-1').exists())
                self.assertTrue((base / 'backups/deployments/incoming-20000102T120000-2').exists())
            if failure == 'successful-retention':
                self.assertFalse((base / 'backups/deployments/incoming-20000101T120000-1').exists())
                self.assertTrue((base / 'backups/deployments/incoming-20000102T120000-2').exists())
            calls = [json.loads(line) for line in (base / 'calls').read_text().splitlines()]
            self.assertEqual(before, {p.name: p.read_bytes() for p in data.iterdir()})
            for call in calls:
                self.assertNotIn('prune', call)
                self.assertNotIn('down', call)
                if call[0] == 'compose':
                    self.assertEqual(call[call.index('-p')+1], 'sosticero')
            return calls, result.stdout + result.stderr, (base / '.env').read_text()

    def test_build_failure_does_not_stop_running_service(self):
        calls, _, environment = self.exercise('build')
        self.assertFalse(any('stop' in call or 'up' in call for call in calls))
        self.assertIn('SOSTICERO_IMAGE=old', environment)

    def test_backup_failure_resumes_only_the_unchanged_service(self):
        calls, _, environment = self.exercise('backup')
        self.assertTrue(any('stop' in call for call in calls))
        self.assertTrue(any('start' in call for call in calls))
        self.assertFalse(any('up' in call for call in calls))
        self.assertIn('SOSTICERO_IMAGE=old', environment)

    def test_migration_failure_resumes_previous_service(self):
        calls, output, environment = self.exercise('migration')
        self.assertIn('simulated migration failure', output)
        self.assertTrue(any(call[0] == 'compose' and 'start' in call for call in calls))
        self.assertIn('SOSTICERO_IMAGE=old', environment)

    def test_snapshot_metadata_failure_resumes_previous_service(self):
        calls, _, environment = self.exercise('metadata')
        self.assertTrue(any(call[0] == 'compose' and 'start' in call for call in calls))
        self.assertFalse(any(call[0] == 'compose' and 'up' in call for call in calls))
        self.assertIn('SOSTICERO_IMAGE=old', environment)

    def test_wrong_backup_device_stops_before_service(self):
        calls, output, _ = self.exercise('mount')
        self.assertIn('backup filesystem is not mounted', output)
        self.assertFalse(any('stop' in call or 'up' in call for call in calls))

    def test_missing_backup_root_stops_before_service(self):
        calls, output, _ = self.exercise('missing')
        self.assertIn('Backup root is missing', output)
        self.assertFalse(any('stop' in call or 'up' in call for call in calls))

    def test_insecure_backup_root_stops_before_service(self):
        calls, output, _ = self.exercise('permissions')
        self.assertIn('Backup root must be private', output)
        self.assertFalse(any('stop' in call or 'up' in call for call in calls))

    def test_migration_copies_and_preserves_original_snapshot(self):
        calls, output, environment = self.exercise('migration-success')
        self.assertIn('copied and verified', output)
        self.assertTrue(any(call[0] == 'compose' and 'up' in call for call in calls))
        self.assertIn('SOSTICERO_IMAGE=localhost/sosticero:incoming-test', environment)

    def test_retention_runs_after_verified_release(self):
        calls, output, _ = self.exercise('successful-retention')
        self.assertIn('Deployed', output)
        self.assertTrue(any(call[0] == 'compose' and 'up' in call for call in calls))

    def test_post_start_failure_reports_state_without_automatic_restore(self):
        calls, output, environment = self.exercise('readiness')
        self.assertTrue(any('up' in call for call in calls))
        self.assertFalse(any('start' in call for call in calls))
        self.assertIn('no automatic data restore', output)
        self.assertIn('SOSTICERO_IMAGE=localhost/sosticero:incoming-test', environment)


if __name__ == '__main__':
    unittest.main()
