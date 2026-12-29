# Proposal

## Why

Deployment snapshots repeatedly include historical database backups, consuming disk space and obscuring recovery choices. Administrators need a clear view of backup status, scheduling and storage use.

## What Changes

- Preserve the completed, reviewed cleanup and protect unusual and incomplete recovery points during future retention.
- Separate application database backups from complete pre-deployment installation snapshots in a clear, configurable backup root, without nesting historical database backups in new deployment snapshots.
- Support a separately mounted backup location selected in Compose, with safe migration and safeguards against a missing or full destination.
- Add administrator backup management with database-backup scheduling, read-only full-installation summary, free space and a warning-only GB target with navigation badges.
- Consolidate database controls, allow automatic-backup switching and confirmed manual deletion, and preview changes to daily, weekly and monthly retention before removing backups.
- Reserve a clearly unavailable Google Drive section without authentication or uploads.
- Apply reviewable deployment-snapshot retention while retaining the existing application backup policy and restore behavior. Verify both recovery paths with disposable data.
- Do not configure off-server backup or remove the application backup feature.

## Capabilities

### New Capabilities

- `deployment-snapshot-retention`: Reviewable retention and safe cleanup of complete deployment recovery points.

### Modified Capabilities

- `data-backup`: Configurable storage, database-backup scheduling, management and warning-only capacity monitoring with compatibility for existing backup workflows.
- `server-deployment`: Separate, self-contained installation snapshots and safe configurable destination handling.

## Impact

Deployment scripts, server Compose configuration, backup and restore paths, migration/runbook documentation, deployment tests, and existing server snapshots are affected. Existing production data and recovery points must remain intact until the applicable reviewed operation is authorized.
