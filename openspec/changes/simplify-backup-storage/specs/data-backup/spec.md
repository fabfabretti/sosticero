# Spec Delta

## MODIFIED Requirements

### Requirement: Configurable retention policy
The system SHALL retain the existing default policy until an administrator configures counts of daily, weekly and monthly recovery points. It SHALL retain the newest backup in each selected distinct period, the union of those points and at least the newest backup. Before applying a changed policy, it SHALL list the backups to delete and require confirmation. Retention SHALL run after a scheduled or manually created backup.

#### Scenario: Retain recent backups
- **WHEN** retention runs and there are fewer backups than the retention limit
- **THEN** no backups are deleted

#### Scenario: Delete backups older than retention window
- **WHEN** retention runs and backups exceed the configured recovery-point counts
- **THEN** backups outside those points are deleted while preserving the newest backup

#### Scenario: Changed backup list
- **WHEN** the backup list changes after a retention preview
- **THEN** applying the old preview is rejected and the administrator must review a new list

### Requirement: Timestamped backup storage
The system SHALL store each backup with a unique timestamp in its filename in a dedicated configurable directory. The server installation SHALL support a separately mounted backup root with a distinct database-backup directory. Backup filenames SHALL be sortable by creation time.

#### Scenario: Backup filename format
- **WHEN** a backup is created
- **THEN** the filename includes the creation timestamp (e.g., `supplenze-YYYY-MM-DDTHH-MM-SS.sqlite` or ISO8601)

#### Scenario: Backups stored in dedicated directory
- **WHEN** a backup is created
- **THEN** it is written to the configured database-backup directory

#### Scenario: Existing backup history is migrated
- **WHEN** the server backup location is changed
- **THEN** existing database backups remain available for listing and restore after a verified migration

## ADDED Requirements

### Requirement: Automatic backup switch
Administrators SHALL be able to turn scheduled database backups on or off without disabling manual backups or safety copies required before imports and restores.

#### Scenario: Automatic backups are disabled
- **WHEN** an administrator disables automatic database backups
- **THEN** scheduled backups stop while manual and pre-operation safety backups remain available

### Requirement: Manual backup deletion
Administrators SHALL be able to delete a selected database backup after explicit confirmation.

#### Scenario: Delete a backup
- **WHEN** an administrator confirms deletion of a listed database backup
- **THEN** only that backup is deleted

### Requirement: Backup destination failures are visible
The application SHALL report failure of a requested safety or manual backup if its configured destination is unavailable, unwritable or full, without silently using a fallback directory.

#### Scenario: Safety backup fails
- **WHEN** a protected operation requires a safety backup and its destination is unavailable
- **THEN** the operation fails without replacing operational data

### Requirement: Administrator backup scheduling
Administrators SHALL be able to disable or select a daily or weekly database-backup schedule and time in Europe/Rome. The system SHALL show the last successful run and report failures, and SHALL avoid duplicate concurrent scheduled backups.

#### Scenario: Scheduled backup
- **WHEN** an enabled schedule becomes due while the app runs
- **THEN** the app creates a database backup and reports its outcome

### Requirement: Administrator backup management
Administrators SHALL have a backup-management destination that preserves manual database backup, listing and confirmed restore. It SHALL show read-only full-installation backup count, size and most recent date without exposing archive contents or granting full-backup management.

#### Scenario: Full installation backup overview
- **WHEN** an administrator opens backup management
- **THEN** full-installation backup status is visible without create, restore or delete actions

### Requirement: Storage warning target
Administrators SHALL be able to set a GB warning target for combined backup usage. Backup management SHALL show usage and available filesystem space when available, and navigation SHALL indicate near and exceeded states. The target SHALL NOT delete backups or block backup creation.

#### Scenario: Target exceeded
- **WHEN** backup usage exceeds the configured warning target
- **THEN** a warning badge appears and no backup is deleted or blocked due to the target

#### Scenario: Disk capacity unavailable
- **WHEN** available filesystem space cannot be determined
- **THEN** the interface reports it as unavailable instead of displaying a fabricated value

### Requirement: Future off-site backup indication
Backup management SHALL identify Google Drive off-site backup as unavailable without providing a working connection, credentials or upload workflow.

#### Scenario: Future option is shown
- **WHEN** an administrator views the Google Drive section
- **THEN** it is clearly labelled unavailable and does not imply backups are being uploaded
