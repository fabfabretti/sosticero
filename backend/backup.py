import os
import json
import fcntl
import hashlib
import shutil
import sqlite3
import tempfile
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple


def check_destination(directory):
    expected = os.environ.get('BACKUP_EXPECTED_DEVICE')
    if not expected:
        if os.environ.get('APP_ENV') == 'production' and os.environ.get('BACKUP_DIR'):
            raise OSError('Dispositivo di backup non configurato.')
        return
    device = Path(directory).stat().st_dev
    if expected != f'{os.major(device)}:{os.minor(device)}':
        raise OSError('Il disco di backup configurato non è disponibile.')


def storage_usage(database_dir, deployment_dir):
    def fail(error):
        raise error

    def allocated(root):
        root = Path(root)
        if not root.is_dir():
            raise OSError('Backup directory unavailable')
        total = 0
        for directory, subdirs, files in os.walk(root, followlinks=False, onerror=fail):
            for name in subdirs + files:
                path = Path(directory) / name
                if path.is_symlink():
                    raise OSError('Unexpected link in backup directory')
                if path.is_file():
                    total += path.stat().st_blocks * 512
        return total

    try:
        database_dir, deployment_dir = Path(database_dir), Path(deployment_dir)
        check_destination(database_dir)
        check_destination(deployment_dir)
        database_size, deployment_size = allocated(database_dir), allocated(deployment_dir)
        if database_dir.stat().st_dev != deployment_dir.stat().st_dev:
            raise OSError('Backup directories are on different filesystems')
        dates = []
        for path in deployment_dir.iterdir():
            if path.is_dir() and not path.is_symlink():
                try:
                    dates.append(datetime.strptime(path.name[9:24], '%Y%m%dT%H%M%S').replace(tzinfo=timezone.utc).timestamp() if path.name.startswith('incoming-') else None)
                except ValueError:
                    pass
        try:
            free = shutil.disk_usage(database_dir).free
        except OSError:
            free = None
        return {'databaseBytes': database_size, 'deploymentBytes': deployment_size,
                'totalBytes': database_size + deployment_size, 'freeBytes': free,
                'deploymentCount': len(dates),
                'deploymentLatest': max((date for date in dates if date is not None), default=None)}
    except (OSError, TypeError):
        return None


def _parse_timestamp_from_filename(filename: str) -> Optional[datetime]:
    """Parse backup timestamp from filename.
    
    Expected format: supplenze-YYYY-MM-DDTHH-MM-SS.sqlite
    """
    try:
        # Remove extension and prefix
        if not filename.startswith('supplenze-') or not filename.endswith('.sqlite'):
            return None
        ts_str = filename[10:-7].split('_', 1)[0]  # Remove 'supplenze-' and '.sqlite'
        # Handle format with hyphens (filesystem safe)
        # Try various formats
        for fmt in ['%Y-%m-%dT%H-%M-%S.%f', '%Y-%m-%dT%H-%M-%S', '%Y-%m-%dT%H%M%S', '%Y%m%dT%H%M%S']:
            try:
                return datetime.strptime(ts_str, fmt)
            except ValueError:
                continue
        # Try direct parse if it's ISO format with colons replaced
        return None
    except Exception:
        return None


def _format_timestamp(dt: datetime) -> str:
    """Format timestamp for backup filename."""
    return dt.strftime('%Y-%m-%dT%H-%M-%S')


def _is_valid_sqlite(db_path: Path) -> bool:
    """Check if a file is a valid SQLite database."""
    try:
        conn = sqlite3.connect(str(db_path))
        cur = conn.cursor()
        cur.execute("SELECT sqlite_version()")
        cur.fetchone()
        conn.close()
        return True
    except Exception:
        return False


@contextmanager
def backup_lock(backup_dir):
    check_destination(backup_dir)
    directory = Path(backup_dir)
    directory.mkdir(parents=True, exist_ok=True)
    fd = os.open(directory / '.backup.lock', os.O_CREAT | os.O_RDWR | getattr(os, 'O_NOFOLLOW', 0), 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        os.close(fd)


def backup_database(db_path: str, backup_dir: str) -> Dict:
    with backup_lock(backup_dir):
        return _backup_database(db_path, backup_dir)


def _backup_database(db_path: str, backup_dir: str) -> Dict:
    """Create a backup of the database using SQLite backup API.
    
    Args:
        db_path: Path to source database
        backup_dir: Directory to store backups
        
    Returns:
        Dict with backup info (filename, size, created_at, path)
    """
    db_path = Path(db_path)
    backup_dir = Path(backup_dir)
    check_destination(backup_dir)
    backup_dir.mkdir(parents=True, exist_ok=True)
    
    # Create timestamped filename
    now = datetime.now()
    fd, reserved = tempfile.mkstemp(prefix=f'supplenze-{now.strftime("%Y-%m-%dT%H-%M-%S.%f")}_', suffix='.sqlite', dir=backup_dir)
    os.close(fd)
    backup_path = Path(reserved)
    filename = backup_path.name
    
    # Use SQLite backup API for consistency
    try:
        src_conn = sqlite3.connect(str(db_path))
        try:
            dst_conn = sqlite3.connect(str(backup_path))
            try:
                src_conn.backup(dst_conn)
                if dst_conn.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
                    raise ValueError('Backup database integrity check failed.')
            finally:
                dst_conn.close()
        finally:
            src_conn.close()
    except Exception:
        backup_path.unlink(missing_ok=True)
        raise
    
    # Get backup info
    stat = backup_path.stat()
    return {
        'filename': filename,
        'size': stat.st_size,
        'created_at': now.isoformat(),
        'path': str(backup_path)
    }


def list_backups(backup_dir: str) -> List[Dict]:
    """List all backups in the backup directory.
    
    Returns:
        List of backup info dicts, sorted by creation time descending
    """
    backup_dir = Path(backup_dir)
    check_destination(backup_dir)
    if not backup_dir.exists():
        return []
    
    backups = []
    for f in backup_dir.glob('supplenze-*.sqlite'):
        if f.is_symlink():
            continue
        ts = _parse_timestamp_from_filename(f.name)
        if ts:
            try:
                stat = f.stat()
                backups.append({
                    'filename': f.name,
                    'size': stat.st_size,
                    'created_at': ts.isoformat(),
                    'path': str(f)
                })
            except Exception:
                continue
    
    # Sort by creation time descending
    backups.sort(key=lambda x: (x['created_at'], x['filename']), reverse=True)
    return backups


def validate_retention(policy):
    if not isinstance(policy, dict) or set(policy) not in ({'daily', 'weekly', 'monthly'}, {'daily', 'weekly', 'monthly', 'perDay'}) or any(
        type(policy[key]) is not int or not 0 <= policy[key] <= 1000 for key in ('daily', 'weekly', 'monthly')
    ) or ('perDay' in policy and (type(policy['perDay']) is not int or not 1 <= policy['perDay'] <= 1000)):
        raise ValueError('Conservazione backup non valida.')
    return policy


def retention_plan(backup_dir, policy):
    policy = validate_retention(policy)
    backups = list_backups(backup_dir)
    buckets = {'daily': set(), 'weekly': set(), 'monthly': set()}
    keep = {backups[0]['filename']} if backups else set()
    identities = []
    daily_counts = {}
    for item in backups:
        date = datetime.fromisoformat(item['created_at'])
        keys = {'daily': date.date().isoformat(), 'weekly': date.isocalendar()[:2], 'monthly': (date.year, date.month)}
        day = keys['daily']
        if day in buckets['daily'] or len(buckets['daily']) < policy['daily']:
            buckets['daily'].add(day)
            daily_counts[day] = daily_counts.get(day, 0) + 1
            if daily_counts[day] <= policy.get('perDay', 1):
                keep.add(item['filename'])
        for kind in ('weekly', 'monthly'):
            key = keys[kind]
            if key not in buckets[kind] and len(buckets[kind]) < policy[kind]:
                buckets[kind].add(key)
                keep.add(item['filename'])
        stat = Path(item['path']).stat(follow_symlinks=False)
        identities.append((item['filename'], stat.st_dev, stat.st_ino, stat.st_size, stat.st_mtime_ns))
    token = hashlib.sha256(json.dumps({'policy': policy, 'identities': identities}, sort_keys=True).encode()).hexdigest()
    return {'token': token, 'delete': [{k: item[k] for k in ('filename', 'created_at', 'size')}
                                      for item in backups if item['filename'] not in keep]}


def apply_retention(backup_dir, policy):
    with backup_lock(backup_dir):
        plan = retention_plan(backup_dir, policy)
        for item in plan['delete']:
            (Path(backup_dir) / item['filename']).unlink()
        return len(plan['delete'])


def delete_backup(backup_dir, filename):
    with backup_lock(backup_dir):
        if not isinstance(filename, str) or filename not in {item['filename'] for item in list_backups(backup_dir)}:
            raise ValueError('Backup non trovato.')
        (Path(backup_dir) / filename).unlink()


def prune_backups(backup_dir: str, retention_count: int = 10, retention_days: int = 7) -> int:
    with backup_lock(backup_dir):
        return _prune_backups(backup_dir, retention_count, retention_days)


def _prune_backups(backup_dir: str, retention_count: int = 10, retention_days: int = 7) -> int:
    """Prune old backups according to retention policy.
    
    Keep backups where (age < retention_days) OR (index < retention_count)
    in terms of recency? The spec says: "keep last N days OR last M backups,
    whichever is greater" - meaning keep backups that are either recent enough
    by days OR are among the most recent M. So a backup is kept if it's newer
    than retention_days ago, OR if it's in the top retention_count by recency.
    
    Args:
        backup_dir: Directory containing backups
        retention_count: Number of most recent backups to always keep
        retention_days: Age threshold in days
        
    Returns:
        Number of backups deleted
    """
    backups = list_backups(backup_dir)
    if not backups:
        return 0
    
    now = datetime.now()
    cutoff = now - timedelta(days=retention_days)
    to_keep = set()
    deleted = 0
    
    # Keep all backups that are among the most recent retention_count OR newer than cutoff
    for i, b in enumerate(backups):
        try:
            created = datetime.fromisoformat(b['created_at'])
        except Exception:
            created = None
        # Retention policy: keep if in top retention_count OR created > cutoff (newer than N days ago)
        if i < retention_count or (created and created > cutoff):
            to_keep.add(b['filename'])
    
    # Delete backups not in to_keep
    backup_dir = Path(backup_dir)
    for b in backups:
        if b['filename'] not in to_keep:
            try:
                (backup_dir / b['filename']).unlink()
                deleted += 1
            except Exception:
                continue
    
    return deleted


def restore_backup(db_path: str, backup_path: str) -> bool:
    """Restore database from backup.
    
    Args:
        db_path: Path to target database
        backup_path: Path to backup file
        
    Returns:
        True if successful
    """
    db_path = Path(db_path)
    backup_path = Path(backup_path)
    
    # Validate backup
    if not backup_path.exists():
        raise FileNotFoundError(f'Backup not found: {backup_path}')
    if not _is_valid_sqlite(backup_path):
        raise ValueError('Invalid or corrupted backup file')
    
    # SQLite coordinates the restore with WAL readers and commits it atomically.
    from contextlib import closing
    with closing(sqlite3.connect(str(backup_path))) as source:
        with closing(sqlite3.connect(str(db_path), timeout=15)) as destination:
            source.backup(destination)
    return True
