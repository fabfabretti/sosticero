#!/usr/bin/env python3
"""Copy stopped backup histories to a new backup root without deleting originals."""
import argparse
import hashlib
from pathlib import Path
import shutil


def manifest(directory):
    result = {}
    for path in sorted(directory.rglob('*')):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise ValueError('Backup history contains a link or unsupported file')
        name = str(path.relative_to(directory))
        if path.is_dir():
            result[name] = None
        else:
            with path.open('rb') as stream:
                result[name] = hashlib.file_digest(stream, 'sha256').hexdigest()
    return result


def migrate(data, snapshots, destination):
    data, snapshots, destination = Path(data), Path(snapshots), Path(destination)
    if not destination.is_dir() or destination.is_symlink():
        raise ValueError('Backup root must be an existing directory')
    root = destination.resolve()
    for source in (data.resolve(), snapshots.resolve()):
        if root == source or root.is_relative_to(source) or source.is_relative_to(root):
            raise ValueError('Backup source and destination must not overlap')
    if any((destination / name).exists() or (destination / name).is_symlink() for name in ('database', 'deployments')):
        raise ValueError('Backup destinations already exist; inspect before retrying')
    for source, name in ((data / 'backups', 'database'), (snapshots, 'deployments')):
        target = destination / name
        if source.exists():
            if source.is_symlink() or not source.is_dir():
                raise ValueError('Backup source must be a real directory')
            before = manifest(source)
            shutil.copytree(source, target, symlinks=False)
            if before != manifest(target) or before != manifest(source):
                raise ValueError('Backup history changed or copy verification failed')
        else:
            target.mkdir(mode=0o700)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data')
    parser.add_argument('snapshots')
    parser.add_argument('destination')
    parser.add_argument('--stopped', action='store_true', required=True)
    args = parser.parse_args()
    migrate(args.data, args.snapshots, args.destination)
    print('Backup histories copied and verified; originals retained.')


if __name__ == '__main__':
    main()
