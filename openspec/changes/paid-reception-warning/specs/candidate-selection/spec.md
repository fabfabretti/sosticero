# Spec Delta

## ADDED Requirements

### Requirement: Paid availability overlapping a ricevimento
An otherwise eligible teacher who declared paid availability SHALL appear in the normal paid candidate group when the period overlaps a ricevimento. The candidate SHALL show an “A ricevimento” warning consistent with other candidate labels. A ricevimento alone SHALL NOT require exceptional assignment confirmation.

#### Scenario: Paid candidate has a ricevimento
- **WHEN** a paid-available teacher has a ricevimento and no other occupied activity in the requested period
- **THEN** the candidate appears in the normal paid group with the “A ricevimento” warning
- **AND** the paid assignment can be saved without exceptional confirmation

#### Scenario: Availability consultation
- **WHEN** availability is consulted for a period with an otherwise eligible paid-available teacher who has a ricevimento
- **THEN** the paid candidate appears with the “A ricevimento” warning

#### Scenario: Another activity also overlaps
- **WHEN** a paid-available teacher has a ricevimento and a lesson or student-group activity in the same period
- **THEN** the existing exceptional handling for that other activity remains required
- **AND** the ricevimento warning remains visible

#### Scenario: Hard restriction applies
- **WHEN** the teacher is absent, inactive, already assigned in the period, or cannot reach the requested campus under existing transfer rules
- **THEN** the ricevimento warning does not bypass the applicable restriction

#### Scenario: Saved paid assignment is revalidated
- **WHEN** a paid assignment overlapping only a ricevimento is saved and subsequently reloaded or revalidated
- **THEN** it remains valid under the same eligibility rules
