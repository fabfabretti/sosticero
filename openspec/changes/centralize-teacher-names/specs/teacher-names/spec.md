# Spec Delta

## Purpose

Maintain one consistent teacher name per stable identity and manage changes through Administration.

## ADDED Requirements

### Requirement: Migrate existing name overrides
The system SHALL migrate each existing teacher name override to the single canonical label `name (originalName)` for the same teacher ID. The migration SHALL be atomic and repeatable without changing the result or linked operational records.

#### Scenario: Existing override
- **WHEN** teacher d134 has override name `Spillari Davide` and original name `Savelli`
- **THEN** its canonical name becomes `Spillari Davide (Savelli)` and its ID and linked records remain unchanged

#### Scenario: Restart after migration
- **WHEN** the application restarts after a successful migration
- **THEN** the canonical name remains unchanged and no duplicate suffix is added

### Requirement: Administration manages teacher names
Administration SHALL allow administrators to edit the canonical name of imported and managed teachers. Names SHALL be nonempty, trimmed, and validated; concurrent edits SHALL not silently overwrite each other. Other users SHALL NOT be able to change teacher names.

#### Scenario: Rename an imported teacher
- **WHEN** an administrator saves a valid name for an imported teacher
- **THEN** the new name is used for that same teacher ID across the application

#### Scenario: Reject unauthorized or stale edit
- **WHEN** a non-administrator submits a rename or an administrator submits an outdated edit
- **THEN** the change is rejected and the current name remains intact

### Requirement: Orari does not edit or decorate names
Orari SHALL display the canonical name without override-specific imported-name decoration or name-editing controls. Its former name-edit API SHALL no longer accept changes.

#### Scenario: View migrated teacher
- **WHEN** staff view an overridden teacher after migration
- **THEN** Orari shows the canonical full label once and offers no name editor

### Requirement: Consistent names and stable identities
Teacher selectors, historical views, exports, communications, and Inbox resolution SHALL use canonical names consistently. Name changes SHALL NOT transfer ownership of schedules, permits, assignments, accounts, balances, or historical facts. Ambiguous Inbox matches SHALL require manual selection.

#### Scenario: Renamed teacher has existing records
- **WHEN** a teacher with existing permits and assignments is renamed
- **THEN** those records remain attached to the same ID and current views use the canonical name

### Requirement: Preserve names during data operations
Timetable imports SHALL preserve an existing canonical name for the same teacher ID. Backups SHALL preserve canonical names. Restoring a supported legacy backup SHALL convert any saved overrides into full canonical labels atomically, and invalid or incompatible data SHALL be rejected without partial changes.

#### Scenario: Reimport changed source label
- **WHEN** a timetable import supplies a different source label for an existing teacher ID
- **THEN** the existing canonical name is retained

#### Scenario: Restore legacy override
- **WHEN** a valid legacy archive containing a teacher override is restored
- **THEN** its full display label becomes the restored canonical name for the same ID
