# Design

## Context

See the proposal. `data/backups` contains SQLite backups used by UI and pre-operation safety flows; `snapshots/incoming-*` contains stopped, checked full-installation archives plus release metadata. The server Compose file is installed independently and the deploy script compares it with the packaged configuration. The reviewed cleanup removed 141 snapshots and reclaimed approximately 30.61 GiB; 40 deployment snapshots and special entries were retained.

## Goals / Non-Goals

**Goals:** Preserve recovery workflows, avoid embedding historical database backups in installation archives, allow a separately mounted backup root and provide clear administrator scheduling and storage status.

**Non-Goals:** Off-server backup, production restore, deleting application backup history, or automatically moving to an unselected second disk.

## Decisions

1. **Retention.** The initial reviewed cleanup is complete. Future automated retention applies the agreed UTC age buckets only after successful snapshot and release verification, preserves unknown entries, and uses the deployment lock. A capacity warning never itself deletes a backup.
2. **Two purposes, one root.** Use `backups/database/` for database recovery and `backups/deployments/` for full pre-deployment recovery. The latter includes the current database, identity store, credentials, metadata and release configuration, but excludes only historical database backups. This retains a self-contained current installation while avoiding the repeating history. Existing archives remain restorable. Removing the application backup feature would break fast in-app restore and pre-operation safety copies.
3. **Mount explicitly.** A single Compose-selected host root contains `database/` and `deployments/`. Bind the first read-write and the second read-only for the app so it can calculate space usage. The host deployment process uses the same root for full snapshots. Require a pre-existing private destination and verify configured mount identity for an external filesystem rather than relying on directory existence. Check free space on both build and backup filesystems; document UID/GID and permissions. A normal directory is the default until a second disk is selected.
4. **Preserve data during cutover.** Copy existing database backups to the new destination while coordinating writers, verify file identities and inventory, switch configuration and verify the UI and isolated recovery workflow before a separately approved deletion of old copies. Leave legacy deployment snapshots in place or migrate them with the same copy-verify approach; do not silently move or prune special recovery points.
5. **Compatibility and restore.** Current application releases must support the defined older backup formats; validate upgrades and restores with representative older backups and current code, without requiring the original image. Fail safely and report unsupported formats. Test full restore in a disposable location and database backup listing and restore on isolated data; never perform a production restore for verification.
6. **Administration.** Add a Gestione backup destination with database scheduling and the existing manual create/list/restore workflow; display full-installation count, size and most recent date read-only. Expose folder usage and disk free space or unavailable status, a configurable GB warning target and accessible navigation badge (proposed near threshold: 80%, exceeded: 100%). The target is advisory and does not trigger deletion or prevent backups. Google Drive is labelled unavailable with no connection or upload controls.
7. **Scheduling.** Support administrator-selected database schedules in Europe/Rome, including disabled, daily and weekly, with visible last success and failure. Reuse the existing application lifecycle scheduling pattern, avoid duplicate concurrent runs, and define catch-up after downtime in the implementation tests. Full-installation snapshots remain deployment-managed and unscheduled in the application.

The operator-facing layout is:

```text
<configured backup root>/
  database/       # app-managed SQLite backups
  deployments/    # operator-managed full-installation recovery points
```

Compose binds `database/` read-write and `deployments/` read-only into distinct container paths. The app calculates deployment-backup usage directly and exposes only aggregate status to authorized administrators; it does not offer endpoints to open, restore, create or delete full snapshots. If usage cannot be calculated, report the total as unavailable rather than undercount. Moving the root is an operator-controlled copy, verification and Compose cutover, not a path entry in the UI.

## Risks / Trade-offs

- [Cleanup irreversibly removes recovery points] → Approve a fresh exact manifest, protect uncertain entries and verify retained recovery points; no off-server copy is assumed.
- [A missing external mount redirects backups to the root filesystem] → Verify the selected mount identity before backup and refuse fallback.
- [Separate snapshot and database history could be lost together] → A second HDD is not off-server backup; retain a later off-server plan and keep secrets private.
- [Copying files while the app writes can produce a misleading migration] → Coordinate writers, verify hashes and preserve originals until reviewed cleanup.
- [Legacy data may be incompatible with new code] → Test representative legacy backups against current code and reject unsupported formats without replacing live data; require explicit recovery approval.
- [Full snapshots include credentials] → Mount full backups read-only and expose only aggregate usage through administrator-authorized endpoints; never expose archive contents through the UI or API.

## Migration Plan

The initial cleanup is complete. Implement and test using disposable data; prepare server directories and a coordinated Compose update, verify copy and mounts, then deploy using the existing release workflow. Preserve originals through verification. If cutover fails, retain both copies and restore the prior configuration only after inspecting actual state; never overwrite newer production data.
