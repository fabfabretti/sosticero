# Spec Delta

## Purpose

Maintain persistent, contextual records of professors who refused substitutions, including correction of individual entries.

## ADDED Requirements

### Requirement: Remove an individual refusal entry
An authorized operator SHALL be able to remove a displayed professor's refusal for its date and row after explicit confirmation. Removal SHALL preserve all assignments and other refusal entries, including entries on other rows from a grouped refusal.

#### Scenario: Confirm removal
- **WHEN** an operator confirms removal of Rossi from a row listing Rossi and Bianchi
- **THEN** only Rossi's refusal on that date and row is removed and remains removed after reload
- **AND** Bianchi's entry and any current assignment remain unchanged

#### Scenario: Cancel removal
- **WHEN** the operator cancels confirmation
- **THEN** no refusal or assignment changes

#### Scenario: Grouped refusal
- **WHEN** the same professor's grouped refusal appears on multiple rows and the operator removes one entry
- **THEN** the other rows' entries remain intact

### Requirement: Accessible removal interaction
Each displayed refusal name SHALL be an accessible action, show a strikethrough on hover and keyboard focus, and be operable by keyboard and touch. Confirmation SHALL identify the selected professor and removal scope.

#### Scenario: Keyboard or touch activation
- **WHEN** an operator activates a refusal name using keyboard or touch
- **THEN** the same confirmation is presented as for a mouse click

### Requirement: Safe concurrent refusal removal
Removal SHALL enforce the row's campus permission and current edit preconditions within the save transaction. Stale, unauthorized, or invalid requests SHALL leave history and assignments unchanged and report an error.

#### Scenario: Concurrent change
- **WHEN** a row changes after it was loaded and before removal is saved
- **THEN** the request is rejected and the operator is shown the current state or prompted to reload

#### Scenario: Missing permission
- **WHEN** an operator without permission for the row's campus attempts removal
- **THEN** no refusal or assignment changes
