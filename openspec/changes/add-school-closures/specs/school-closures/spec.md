# School closures

## Purpose

Allow administrators to represent school closures by date, period and campus so operational calculations reflect when school is closed.

## ADDED Requirements

### Requirement: Manage closures
Administrators SHALL be able to add, edit and remove dated closures for selected timetable periods or all periods, applying to Centrale, Succursale or both. Closure settings SHALL persist and be included in backups.

#### Scenario: Partial closure
- **WHEN** an administrator saves a closure for periods 5 through 7 at Centrale on 23 December 2026
- **THEN** those periods are closed at Centrale and remain open at Succursale

#### Scenario: Whole day and both campuses
- **WHEN** an administrator saves a whole-day closure for both campuses
- **THEN** every timetable period on that date is closed at both campuses

### Requirement: Exclude closed periods
The system SHALL exclude periods closed at the applicable campus from effective absence hours, substitution demand and related totals, including historical reports, and SHALL prevent new assignments in those periods.

#### Scenario: Partial closure and absence
- **WHEN** a teacher is absent across periods 4 through 7 at a campus closed in periods 5 through 7
- **THEN** only period 4 counts as an absence or generates substitution demand

#### Scenario: Other campus remains open
- **WHEN** Centrale is closed for a period but Succursale is open
- **THEN** an absence at Succursale for that period remains eligible for normal counting and substitution

### Requirement: Protect existing records
Adding or expanding a closure SHALL identify affected assignments requiring acceptance or communication and block saving until they are freed. This check SHALL apply regardless of whether the date is past or future. Ordinary absences SHALL NOT block a closure.

#### Scenario: Existing future assignment
- **WHEN** a closure is proposed for a future period with an existing affected substitution requiring acceptance or communication
- **THEN** saving is blocked and the conflicting assignment is identified for review

#### Scenario: Ordinary assigned substitution
- **WHEN** a closure is saved over an assigned substitution that does not require acceptance or communication
- **THEN** the affected assignment is freed

#### Scenario: No conflicts
- **WHEN** no affected records conflict with a proposed closure
- **THEN** the administrator can save it

### Requirement: Uncertain campus
The system SHALL flag records whose campus cannot be determined for review and SHALL NOT silently attribute them to a campus. An uncertain assignment that could overlap a proposed closure SHALL block saving until resolved.

#### Scenario: Unknown location
- **WHEN** an existing assignment has no determinable campus and its period overlaps a closure for one campus
- **THEN** the closure cannot be saved until the uncertainty is resolved

### Requirement: Preserve unrelated data
Closure changes SHALL preserve absence records and SHALL update affected derived views and statistics consistently. Removing a closure SHALL restore normal calculation for the affected periods without restoring freed assignments.

#### Scenario: Reopen a period
- **WHEN** an administrator removes a closure
- **THEN** the affected periods are calculated normally again without deleting existing data

### Requirement: Warn about permits on closed periods
The permit register and permit entry SHALL warn when a selected period overlaps a closure at the teacher's scheduled campus. Permit records and balances SHALL remain unchanged until an operator corrects them.

#### Scenario: Permit during closure
- **WHEN** a permit includes a period closed at the teacher's campus
- **THEN** Permessi displays the existing warning icon for that period
- **AND** the permit balance is not silently changed
