# Spec Delta

## ADDED Requirements

### Requirement: Separated configurable recovery storage
The installation SHALL support a Compose-selected backup root with distinct database and deployment snapshot directories. New deployment snapshots SHALL contain the current operational databases, credentials, metadata and recovery configuration, without embedding historical application database backups.

#### Scenario: New deployment snapshot
- **WHEN** a pre-deployment recovery snapshot is created
- **THEN** it is restorable using a compatible current application and the required configuration without the historical database-backup directory or original container image

#### Scenario: Existing snapshot
- **WHEN** an existing full deployment archive is selected for recovery
- **THEN** its original format remains supported

#### Scenario: Full backup overview
- **WHEN** the application reports full-installation backup status
- **THEN** it calculates storage usage from a read-only backup directory and exposes no archive contents or full-backup management actions

### Requirement: Backup mount validation
The deployment SHALL validate the configured backup destination, including expected mount identity when a separate disk is configured, permissions and sufficient free space on relevant filesystems. It SHALL stop before replacing the running service if validation fails and SHALL NOT silently write to an underlying unmounted directory.

#### Scenario: Backup disk is missing
- **WHEN** the configured separate backup filesystem is not mounted as expected
- **THEN** deployment fails before stopping the service and does not create a replacement backup directory

### Requirement: Verified backup storage migration
Changing backup locations SHALL preserve existing backups until copied contents, permissions, availability and recovery paths have been verified. Removing the old copies SHALL require a separately reviewed cleanup.

#### Scenario: Interrupted migration
- **WHEN** copying or validation of a backup destination fails
- **THEN** the original backups remain available and no cleanup is performed
