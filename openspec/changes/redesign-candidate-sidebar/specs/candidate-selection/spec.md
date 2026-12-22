# Spec Delta

## ADDED Requirements

### Requirement: Coherent candidate presentation
Teacher entries SHALL show the name, affinity badges, kind and distinct issue warnings, teaching profile and classes, and workload counts in that order. Only a blocked teacher's name SHALL be struck through, with the blocking reason immediately following it. Other text SHALL remain readable.

#### Scenario: Blocked teacher
- **WHEN** a listed teacher is absent or already assigned in the selected hour
- **THEN** only their name is struck through and the reason appears immediately beside it

#### Scenario: Teacher affinities
- **WHEN** a teacher teaches the covered class or shares the target CDC
- **THEN** the applicable existing star badges appear above the kind and warnings
- **AND** a matching CDC is visually emphasized with readable theme-appropriate contrast

#### Scenario: Profile and counts
- **WHEN** a teacher is displayed
- **THEN** their role, CDC and weekly classes remain visible along with total assigned hours and today's hours
- **AND** accepted paid hours are additionally shown only on paid options

### Requirement: Distinct candidate warnings
Candidate entries SHALL present the kind once and identify each relevant issue without repeating equivalent status text. Other-campus candidates SHALL retain a muted appearance and display an other-campus warning regardless of kind. Disabled hours SHALL display an explicit warning. Exceptional assignments SHALL retain their confirmation.

#### Scenario: Other-campus ITP compresenza
- **WHEN** an ITP compresenza candidate is at a different known campus from the selected row
- **THEN** the entry is muted and displays an Altra sede warning

#### Scenario: Disabled POT family hour
- **WHEN** a POT-family hour is disabled
- **THEN** the entry displays the hour kind and a distinct Ora disabilitata warning

#### Scenario: Occupied paid option
- **WHEN** a paid candidate has a conflicting POT/CSS activity
- **THEN** the paid kind and an Occupato warning identifying the activity appear without a duplicate status or Usa comunque line

### Requirement: Accepted paid candidate workload
Paid candidate counts, ordering and least-used indicators SHALL use paid assignments with Accettato status across the stored assignment history, including future dates. Counts SHALL be calculated from state already loaded for the request without additional data requests. Non-paid options SHALL not show the paid count.

#### Scenario: Accepted and unaccepted assignments
- **WHEN** a teacher has two accepted paid assignments and one unaccepted paid assignment
- **THEN** their paid option shows two paid hours and is ordered using two

#### Scenario: Minimum and ties
- **WHEN** selectable paid candidates share the minimum accepted paid count
- **THEN** each receives a star and blocked candidates do not determine the minimum

#### Scenario: No selectable paid candidate
- **WHEN** all paid options are blocked
- **THEN** none is marked as the least-used available candidate

### Requirement: Preserve non-teacher and consultation details
The drawer SHALL retain meaningful recovery balance and expiration, uncertain campus, consultation, entry/exit and manual-option information without implying that non-teacher options are teachers. Consultation SHALL not fabricate class or CDC affinity.

#### Scenario: Recovery candidate
- **WHEN** a recovery candidate is displayed
- **THEN** its remaining recovery hours, convenience and expiration information remain available

## MODIFIED Requirements

### Requirement: Explicit exceptional assignment
Assigning a visible unavailable candidate SHALL require explicit confirmation naming the teacher, hour and occupied type. The server SHALL reject the assignment without that confirmation. Absence, double booking, retired teachers and hidden types SHALL remain non-overridable restrictions.

#### Scenario: Confirmed compresenza exception
- **WHEN** the office selects a visible occupied compresenza candidate and confirms
- **THEN** the assignment is accepted if no hard restriction applies and records that it was exceptional

#### Scenario: Cancel exceptional action
- **WHEN** the office cancels exceptional-assignment confirmation
- **THEN** no assignment changes

#### Scenario: Direct assignment without confirmation
- **WHEN** an API request assigns an occupied candidate without explicit exceptional confirmation
- **THEN** the server rejects it

#### Scenario: Hard restriction wins
- **WHEN** an absent or already assigned teacher is requested with exceptional confirmation
- **THEN** the server rejects it with the existing restriction reason
