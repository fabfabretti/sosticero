# Spec Delta

## ADDED Requirements

### Requirement: Articulation absence selection
The absence entry dialog SHALL allow staff to search for and select a whole class or a named articulation, and SHALL display saved group absences with their parent class and group name.

#### Scenario: Group absence
- **WHEN** staff mark 1CE [francese] absent for a period
- **THEN** that group is absent and 1CE [tedesco] remains present unless separately marked absent

#### Scenario: Whole class absence
- **WHEN** staff mark 1CE absent for a period
- **THEN** all its groups are absent for that period

### Requirement: Whole-class lessons with partial group absence
A partial group absence SHALL NOT treat a whole-class lesson as entirely out while another group remains present.

#### Scenario: Shared lesson continues
- **WHEN** only 1CE [francese] is absent during a lesson for the whole of 1CE
- **THEN** the lesson remains in effect for the other students and its teacher is not released by that absence alone
