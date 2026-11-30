# Spec Delta

## ADDED Requirements

### Requirement: Articulation candidate
A teacher scheduled with another group of the same parent class and period SHALL be identifiable as Compresenza articolazione with the teacher's group shown. Existing visibility, availability, confirmation and hard restriction policies SHALL apply; room equality SHALL NOT be required for this relationship.

#### Scenario: Other language group
- **WHEN** Ferron is absent from 1CE [tedesco] and Gibellini teaches 1CE [francese] in the same period and campus
- **THEN** Gibellini is offered as Compresenza articolazione subject to applicable policies and restrictions
- **AND** her existing group commitment is visible

#### Scenario: Hard restrictions
- **WHEN** that teacher is absent or already assigned elsewhere in the period
- **THEN** the teacher cannot be assigned to the uncovered group

### Requirement: Release depends on all students in the lesson
Automatic class-out availability SHALL require all groups covered by a lesson to be out. Unknown group membership SHALL NOT by itself establish that the teacher is released or belongs to a particular group.

#### Scenario: One group out
- **WHEN** a teacher teaches the whole class and only one group is out
- **THEN** that absence alone does not make the teacher available

#### Scenario: Group lesson out
- **WHEN** a teacher teaches only an absent group and has no other commitment in that hour
- **THEN** existing automatic availability rules apply
