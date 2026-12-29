# Permit Advances

## Purpose

Track explicitly designated substitution hours that can later be applied to a teacher's permit.

## ADDED Requirements

### Requirement: Explicit advance assignment
Manual assignment SHALL offer Anticipo permesso as a distinct hour type. Each saved advance represents one hour for its assigned teacher. Existing RP assignments SHALL retain their current behavior and SHALL NOT become advances based on their dates.

#### Scenario: Explicit advance
- **WHEN** a manual substitution is saved as Anticipo permesso
- **THEN** one advance hour is available for that teacher without requiring an existing permit

#### Scenario: Recovery before a recorded permit
- **WHEN** an RP assignment recovers an already recorded future permit before its date
- **THEN** it remains an RP linked through the existing flow and is not an available advance

### Requirement: Available advances register
Permessi SHALL show available advance hours by teacher, including the original substitution date and period. Advances SHALL be shared across sedi. Fully applied advances SHALL leave the available list while remaining traceable in the linked permit.

#### Scenario: Cross-campus use
- **WHEN** a teacher earns an advance in one sede and records a permit in the other
- **THEN** the advance is available for that permit if its date qualifies

### Requirement: Optional reconciliation
Creating or editing a dated permit SHALL offer an optional number of eligible advance hours, with a preview of the selected assignments and remaining permit debt. Eligible advances belong to the same teacher, are unallocated, and occur on or before the permit date. Selection SHALL use oldest date and period first, with a deterministic tie breaker.

#### Scenario: Partial reconciliation
- **WHEN** a two-hour permit is saved with one eligible advance selected
- **THEN** one advance is linked and one hour remains to recover

#### Scenario: Scheduled advance
- **WHEN** an explicitly designated advance is scheduled on or before a future permit date
- **THEN** it can be reserved before it occurs and the preview identifies it as scheduled

#### Scenario: Later advance excluded
- **WHEN** an advance is dated after the permit
- **THEN** it cannot be applied to that permit

### Requirement: Protected advance lifecycle
An advance linked to a permit SHALL NOT be deleted, reassigned or changed in a way that invalidates its link. The user SHALL be told which permit uses it. Removing the reconciliation in permit editing SHALL release the advance for reuse.

#### Scenario: Attempt to remove a used advance
- **WHEN** a user removes a linked advance assignment
- **THEN** the operation fails without changing either record and identifies the linked permit

#### Scenario: Undo reconciliation
- **WHEN** a user explicitly removes a linked advance from a permit and saves
- **THEN** the advance becomes available again and the permit's remaining hours increase

### Requirement: Atomic and portable advance links
Advance reconciliation SHALL be saved atomically with the permit and validated against current availability and capacity. Links SHALL survive reload, backup and archive round trips; malformed, duplicate, dangling, wrong-teacher or date-invalid links SHALL reject imports atomically. Legacy data without advances SHALL remain valid.

#### Scenario: Competing saves
- **WHEN** two saves attempt to use the same available advance
- **THEN** at most one succeeds and the other preserves its draft and reports a conflict
