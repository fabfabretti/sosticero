# Backup management

Amministrazione → Gestione backup shows the database backup schedule, database backups and their restore action, storage use and a read-only summary of full installation snapshots. The GB target is a warning: it does not prevent backups or itself delete anything. A warning appears at 80% of the target and when the target is exceeded. Google Drive is not connected.

Database schedules use Europe/Rome time. Daily or weekly backups missed during downtime run after the application starts; the first occurrence after a schedule is saved is not backdated. Automatic database backup on startup remains enabled until an administrator saves a schedule. Manual backups and the safety copies created before imports and restores continue to work. A database restore replaces current school data; full installation snapshots are managed by the deployment operator.

The database section can turn automatic backups on or off without disabling manual backups or safety copies. Its retention settings keep the chosen number of newest backups per day for the selected number of distinct days, plus the newest backup from each selected ISO week and calendar month. The union is retained, and at least the newest backup is kept. Before changing the settings, the app lists the backups that will be deleted and requires confirmation; if the list changes, it must be reviewed again. Administrators can also delete individual database backups after confirmation.

The host backup root defaults to `backups/` beside server `compose.yaml`:

```text
backups/
  database/       app-managed database backups
  deployments/    full pre-deployment recovery snapshots
```

`SOSTICERO_BACKUP_ROOT` in the server `.env` selects another existing root. Compose mounts `database/` read-write and `deployments/` read-only. The backup root must be private and owned by the operator. `SOSTICERO_BACKUP_DEVICE` is the filesystem device number in `major:minor` form; deployment and the app reject a different filesystem rather than silently writing to the wrong disk. The first migration to the default root records this value automatically. A device number can change after a disk move or reboot; verify the intended filesystem is mounted before updating it.

To inspect the device number of a mounted backup root:

```sh
python3 -c 'import os,sys; d=os.stat(sys.argv[1]).st_dev; print(f"{os.major(d)}:{os.minor(d)}")' /path/to/backup-root
```

For a future disk move, stop and coordinate all writers, copy the complete root to an existing private directory on the mounted target, and verify file contents and permissions before changing `SOSTICERO_BACKUP_ROOT` and `SOSTICERO_BACKUP_DEVICE` in the server `.env`. Deploy and verify both container mounts and backup availability. Keep the old copy until its removal has been separately reviewed. Never copy a live SQLite database file as a backup.

The first rollout copies and verifies the previous `data/backups/` and `snapshots/` histories into the new root while the application is stopped. It retains the old directories, so they temporarily use additional disk space. Partial migration is retained for inspection and is not overwritten automatically.

Deployment snapshots include current installation data, accounts, credentials and configuration, but not the historical `database/` backups. Treat them as private. After a successful release and verified recovery snapshot, deployment retention keeps all snapshots younger than seven days, one per UTC day through 30 days, one per UTC ISO week through 90 days and one per UTC month thereafter, with at least two. Unknown, incomplete, corrupt and future-dated entries are left alone. Backup warning targets do not change this policy.

A local second disk does not protect against loss of the server. Off-server backups are not configured. Recovery can discard newer writes; preserve the current installation and verify compatibility with the current application before an explicitly approved restore.
