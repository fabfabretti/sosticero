# Spec Delta

## ADDED Requirements

### Requirement: Override preview supports manual recoveries
Timetable override preview and save SHALL work when manual permit recoveries exist, while retaining impact checks for dated operational records and preserving those records.

#### Scenario: Save with a manual recovery
- **WHEN** staff preview and save a valid timetable edit while a manual permit recovery exists
- **THEN** the preview and save succeed without interpreting its permit identifier as a date
- **AND** the manual recovery and existing operational records remain unchanged except for legitimate impact review updates

#### Scenario: Existing assignment is affected
- **WHEN** an edit affects an existing substitution assignment, including one linked to a permit
- **THEN** the impact preview retains the assignment and warns staff when it requires review

### Requirement: Timetable save errors are visible at the draft
The timetable editor SHALL display preview and save failures beside the active teacher's editor and retain the draft for correction or retry.

#### Scenario: Preview fails
- **WHEN** a timetable override preview fails
- **THEN** the error is visible beside the active editor and the unsaved cells and dates remain available

#### Scenario: Save fails after preview
- **WHEN** saving a previewed timetable override fails
- **THEN** the error is visible beside the active editor and the draft remains available
