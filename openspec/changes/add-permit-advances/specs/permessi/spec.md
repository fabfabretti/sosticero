# Spec Delta

## MODIFIED Requirements

### Requirement: Permit register
The Permessi screen SHALL show one record per teacher/date with Docente, Data permesso, optional Data richiesta, Ore di permesso and Ore da recuperare. The compact entry form SHALL sit in a left sidebar beside the table on desktop. Warning and error areas SHALL reserve space so controls do not shift. Users SHALL be able to add, edit and delete records. The register SHALL also show the recovery deadline, numeric Ore recuperate and Dettaglio recuperi with dates and periods. Ore da recuperare SHALL equal recorded periods minus linked RP assignments, manual recoveries and reconciled advances. Teachers with outstanding hours SHALL be highlighted, with expired outstanding hours explicitly marked Scadute. Reconciled advances SHALL be labelled Anticipo with their substitution date and period in recovery details and the printable report.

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

#### Scenario: Mixed recoveries
- **WHEN** a three-hour permit has one linked RP and two reconciled advances
- **THEN** it has zero hours remaining and its details identify each recovery type

### Requirement: Stable identity and protected permit edits
A permit SHALL retain its identity through valid edits. The system SHALL reject deleting a recovered permit, changing its teacher, reducing its hours below linked recoveries, or changing its date so a linked recovery falls outside its valid window. Failed edits SHALL leave all records unchanged. Reconciled advances count toward the protected total and SHALL occur on or before the permit date; their links remain unless explicitly removed.

#### Scenario: Protected linked permit
- **WHEN** a permit with two recovered hours is reduced to one hour or deleted
- **THEN** the edit is rejected with an explanation requiring resolution of its RP assignments first

#### Scenario: Valid date edit
- **WHEN** a permit date changes and all linked recovery dates remain within the resulting window
- **THEN** its identity and links remain unchanged and its derived deadline updates

#### Scenario: Date invalidates an advance
- **WHEN** a permit is moved before the date of a linked advance
- **THEN** the save is rejected unless that link is explicitly removed
