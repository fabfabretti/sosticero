# Spec Delta

## MODIFIED Requirements

### Requirement: Permit register
The Permessi screen SHALL show one record per teacher/date with Docente, Data permesso, optional Data richiesta, Ore di permesso and Ore da recuperare. The compact entry form SHALL sit in a left sidebar beside the table on desktop. Warning and error areas SHALL reserve space so controls do not shift. Users SHALL be able to add, edit and delete records. The register SHALL also show the recovery deadline, numeric Ore recuperate and Dettaglio recuperi with dates and periods. Ore da recuperare SHALL equal recorded periods minus linked RP assignments and manual recoveries. Teachers with outstanding hours SHALL be highlighted, with expired outstanding hours explicitly marked Scadute.

#### Scenario: Record two periods
- **WHEN** the user records Contartase on 2026-10-12 for periods 2 and 3
- **THEN** the table shows the teacher, date, both periods and 2 ore da recuperare
- **AND** the record remains after reloading

#### Scenario: Edit or delete a record
- **WHEN** the user validly changes a permit's periods or deletes a permit with no linked recoveries
- **THEN** the register and the affected day's derived absences reflect the saved change

#### Scenario: Existing teacher and date
- **WHEN** the user adds a permit for a teacher/date already recorded
- **THEN** the application directs the user to edit the existing record rather than creating a duplicate

### Requirement: Permanent oldest-first recovery attribution
Each RP assignment SHALL recover exactly one hour from the oldest permit for its teacher with remaining capacity and a valid date window. Attribution SHALL remain fixed after saving. Balances and recovery details SHALL derive from linked assignments and manual recoveries, including future scheduled assignments as reserved recoveries; outstanding totals SHALL distinguish expired from date-eligible hours.

#### Scenario: Multiple permits
- **WHEN** two permits qualify and the older has one remaining hour
- **THEN** the next RP assignment links to the older permit and the following assignment uses the newer permit

#### Scenario: Backdated permit does not move history
- **WHEN** an older permit is added after an RP assignment was saved
- **THEN** the existing assignment retains its original permit link

#### Scenario: Future assignment reserves capacity
- **WHEN** the final available hour is assigned to a future substitution within the permit window
- **THEN** it is counted and dated in recovery details and cannot fund another assignment

### Requirement: Stable identity and protected permit edits
A permit SHALL retain its identity through valid edits. The system SHALL reject deleting a recovered permit, changing its teacher, reducing its hours below linked and manual recoveries, or changing its date so a linked recovery falls outside its valid window. Failed edits SHALL leave all records unchanged.

#### Scenario: Protected linked permit
- **WHEN** a permit with two recovered hours is reduced to one hour or deleted
- **THEN** the edit is rejected with an explanation requiring resolution of its RP assignments first

#### Scenario: Valid date edit
- **WHEN** a permit date changes and all linked recovery dates remain within the resulting window
- **THEN** its identity and links remain unchanged and its derived deadline updates

## ADDED Requirements

### Requirement: Manual permit recovery
The permit edit form SHALL allow users to mark available recovery slots as manually recovered, with a note for each, and edit or remove those entries. Slots SHALL represent quantities rather than specific original permit periods. Existing linked substitutions SHALL remain read-only and unchanged. Manual entries SHALL require no recovery date and SHALL be allowed after the deadline.

#### Scenario: Record and display manual recovery
- **WHEN** a user marks an available slot manually recovered with a note and saves
- **THEN** the register displays it as manually recovered with the note
- **AND** the permit and teacher remaining balances decrease by one
- **AND** the slot cannot also fund an RP assignment

#### Scenario: Correct a manual recovery
- **WHEN** the user edits its note or removes a manual recovery and saves
- **THEN** the register reflects the correction and removal restores one outstanding hour
- **AND** existing substitution recoveries remain unchanged

#### Scenario: Expired permit
- **WHEN** the user manually recovers a remaining hour on an expired permit
- **THEN** the manual recovery saves without a recovery date and the expired balance decreases

### Requirement: Manual recovery integrity and portability
Manual recoveries SHALL be saved atomically with permit edits and included in concurrency checks, backups and validated archive round trips. Missing manual recoveries in legacy data SHALL mean none. Invalid references or total recoveries exceeding permit hours SHALL reject the entire write or import without altering existing data.

#### Scenario: Concurrent assignment
- **WHEN** an RP assignment consumes capacity after a permit edit was opened and the edit would over-recover it
- **THEN** saving is rejected with a conflict or validation explanation and preserves both records and the user's draft

#### Scenario: Archive compatibility
- **WHEN** a permit with manual and substitution recoveries is exported and imported
- **THEN** both kinds and manual notes remain associated with the same permit
- **AND** an older archive without manual recoveries imports without inventing any

#### Scenario: Invalid archive
- **WHEN** an archive contains a dangling manual recovery or total recoveries exceed a permit's hours
- **THEN** the whole import fails without changing existing data
