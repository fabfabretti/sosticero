# Spec Delta

## ADDED Requirements

### Requirement: Occupied assignment communication and acceptance
Exceptional occupied teacher assignments SHALL expose independent Comunicato and Accettata controls. This SHALL include previously saved assignments recorded as exceptional. Missing statuses SHALL be unset; status changes SHALL persist and require existing campus authorization.

#### Scenario: Existing occupied POT assignment
- **WHEN** a previously saved POT assignment is recorded as exceptional and has no communication statuses
- **THEN** both controls appear unset without modifying the assignment
- **AND** an authorized user can set either status independently and see it after reload

#### Scenario: Unauthorized status change
- **WHEN** a user without permission for the assignment's campus attempts to change a status
- **THEN** the request is rejected without changing the assignment

#### Scenario: Occupied teacher declines
- **WHEN** an authorized user records Rifiutata on an exceptional occupied assignment
- **THEN** the assignment is removed and the teacher is recorded in the row's refusal history

#### Scenario: Existing workflows remain intact
- **WHEN** an assignment is paid, a permit recovery, or subject to a campus-change notice
- **THEN** its existing confirmation behavior remains available without duplicate controls

### Requirement: Copy occupied assignment request
An occupied assignment SHALL offer a copyable Italian request using the existing substitution-message style, containing the date, period, class, room, campus, teacher and current user's name. Missing room or campus SHALL be shown as da verificare. A reliably known occupied activity SHALL be mentioned; otherwise the activity clause SHALL be omitted.

#### Scenario: Copy POT request
- **WHEN** a user copies a request for a teacher scheduled for POT
- **THEN** the message asks for availability during the POT hour and ends with the user's name
- **AND** neither Comunicato nor Accettata changes

#### Scenario: Activity unavailable
- **WHEN** the occupied activity cannot be determined reliably
- **THEN** the message remains usable without naming an activity

#### Scenario: Clipboard failure
- **WHEN** copying fails
- **THEN** the user receives visible feedback and neither status changes

### Requirement: Preserve occupied confirmation data
Occupied assignment statuses SHALL survive reload and supported backup export and restore. Replacing or removing an assignment SHALL NOT transfer its statuses to another teacher. An unchanged save SHALL preserve its statuses and exceptional classification.

#### Scenario: Backup round trip
- **WHEN** a marked occupied assignment is exported and restored
- **THEN** its statuses remain unchanged

#### Scenario: Replacement
- **WHEN** the occupied teacher is replaced
- **THEN** the new assignment does not inherit the previous teacher's statuses

#### Scenario: Unchanged assignment
- **WHEN** an existing occupied assignment is saved without changing the assignment
- **THEN** its exceptional classification and statuses remain unchanged
