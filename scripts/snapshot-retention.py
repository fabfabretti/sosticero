#!/usr/bin/env python3
"""Read-only inventory of deployment recovery points."""
import argparse
from datetime import datetime, timedelta, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import tarfile
import tempfile


def signature(path):
    result = []
    for item in [path, *sorted(path.rglob('*'))]:
        stat = item.lstat()
        result.append((str(item.relative_to(path)), stat.st_dev, stat.st_ino, stat.st_mode, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns))
    return result


def inventory(root, now, cache=None):
    entries, protected = [], []
    for path in Path(root).iterdir():
        match = re.fullmatch(r'incoming-(\d{8}T\d{6})-\d+', path.name)
        try:
            if not match or path.is_symlink() or not path.is_dir():
                raise ValueError('unrecognized')
            date = datetime.strptime(match[1], '%Y%m%dT%H%M%S').replace(tzinfo=timezone.utc)
            if date > now:
                raise ValueError('future')
            files = list(path.rglob('*'))
            if any(p.is_symlink() or not (p.is_file() or p.is_dir()) for p in files):
                raise ValueError('unsupported file')
            if not all((path / name).is_file() for name in ('data.tar', 'checksums.json', '.env', 'compose.yaml')):
                raise ValueError('incomplete')
            entries.append((date, path, sum(p.stat().st_blocks * 512 for p in files if p.is_file()), signature(path)))
        except (ValueError, KeyError, TypeError, OSError, tarfile.TarError):
            protected.append(path.name)
    entries.sort(key=lambda entry: (entry[0], entry[1].name), reverse=True)
    verified, checked_at, retained, buckets = {}, {}, set(), {}

    def valid(entry):
        date, path, _, identity = entry
        if path.name in verified:
            return verified[path.name]
        try:
            cached = (cache or {}).get(path.name, {})
            checked = datetime.fromisoformat(cached.get('checked', ''))
            if checked.tzinfo and timedelta(0) <= now - checked < timedelta(days=7) and cached.get('signature') == [list(item) for item in identity]:
                verified[path.name] = True
                checked_at[path.name] = cached['checked']
                return True
        except (ValueError, TypeError, AttributeError):
            pass
        try:
            checksums = json.loads((path / 'checksums.json').read_text())
            expected = checksums['archive_sha256']
            h = hashlib.sha256()
            with (path / 'data.tar').open('rb') as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b''):
                    h.update(block)
            if h.hexdigest() != expected:
                raise ValueError('checksum mismatch')
            found = {}
            with tarfile.open(path / 'data.tar', 'r:') as archive:
                names = set()
                for member in archive:
                    name = Path(member.name)
                    if (name.is_absolute() or '..' in name.parts or not name.parts or name.parts[0] != 'data'
                            or member.name in names or not (member.isdir() or member.isfile())):
                        raise ValueError('invalid archive')
                    names.add(member.name)
                    if member.isfile():
                        digest = hashlib.sha256()
                        with archive.extractfile(member) as stream:
                            for block in iter(lambda: stream.read(1024 * 1024), b''):
                                digest.update(block)
                        found[member.name] = digest.hexdigest()
            if (found != {k: v for k, v in checksums.items() if k != 'archive_sha256'}
                    or not {'data/supplenze.sqlite', 'data/auth.sqlite', 'data/.sosticero-production'} <= found.keys()):
                raise ValueError('invalid archive contents')
            if signature(path) != identity:
                raise ValueError('snapshot changed during verification')
            verified[path.name] = True
            checked_at[path.name] = now.isoformat()
        except (ValueError, KeyError, TypeError, OSError, tarfile.TarError):
            protected.append(path.name)
            verified[path.name] = False
        return verified[path.name]

    for entry in entries:
        date, path, _, _ = entry
        age = now - date
        key = ('all', path.name) if age < timedelta(days=7) else (
            ('day', date.date()) if age < timedelta(days=30) else (
                ('week', date.isocalendar()[:2]) if age < timedelta(days=90) else ('month', date.year, date.month)))
        buckets.setdefault(key, []).append(entry)
    for group in buckets.values():
        for entry in group:
            if valid(entry):
                retained.add(entry[1].name)
                break
        else:
            retained.update(entry[1].name for entry in group)
    newest = []
    for entry in entries:
        if valid(entry):
            newest.append(entry[1].name)
            if len(newest) == 2:
                break
    if len(newest) < min(2, len(entries)):
        retained.update(entry[1].name for entry in entries)
    retained.update(newest)
    return {
        'as_of': now.isoformat(),
        'snapshots': [{'name': path.name, 'date': date.isoformat(), 'allocated_bytes': size,
                       'retain': path.name in retained, '_signature': identity} for date, path, size, identity in entries if path.name not in protected],
        'protected': sorted(protected),
        'reclaimable_bytes': sum(size for _, path, size, _ in entries if path.name not in retained and path.name not in protected),
        '_verified': {path.name: {'checked': checked_at[path.name], 'signature': identity} for _, path, _, identity in entries if verified.get(path.name)},
    }


def prune(directory, result):
    root = Path(directory).resolve()
    candidates = [item for item in result['snapshots'] if not item['retain']]

    def verify(item):
        path = root / item['name']
        if path.is_symlink() or not path.is_dir() or path.resolve().parent != root or signature(path) != item['_signature']:
            raise ValueError('Snapshot changed before cleanup: ' + item['name'])
        return path

    for item in result['snapshots']:
        verify(item)
    for item in candidates:
        shutil.rmtree(verify(item))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory')
    parser.add_argument('--prune', action='store_true', help='Remove expired valid snapshots while holding the deployment lock')
    args = parser.parse_args()
    cache_path = Path(args.directory).resolve().parent / '.deployment-verification-cache.json'
    try:
        cache = json.loads(cache_path.read_text())
        if not isinstance(cache, dict):
            cache = {}
    except (OSError, ValueError):
        cache = {}
    result = inventory(args.directory, datetime.now(timezone.utc), cache)
    if args.prune:
        try:
            lock_stat, path_stat = os.fstat(9), Path('.deploy.lock').stat()
            if (lock_stat.st_dev, lock_stat.st_ino) != (path_stat.st_dev, path_stat.st_ino):
                raise ValueError('Deployment lock does not match')
            fcntl.flock(9, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except (OSError, ValueError) as error:
            raise ValueError('Deployment lock is required for cleanup') from error
        prune(args.directory, result)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode='w', dir=cache_path.parent, prefix='.deployment-verification-', delete=False) as output:
                temporary = output.name
                json.dump(result['_verified'], output)
            os.replace(temporary, cache_path)
        finally:
            if temporary and os.path.exists(temporary):
                os.unlink(temporary)
    result.pop('_verified')
    for item in result['snapshots']:
        item.pop('_signature')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
