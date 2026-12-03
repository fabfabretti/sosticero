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

### Requirement: Candidate for unresolved articulation
Teachers linked to the same parent class and period as an explicitly unresolved articulation SHALL be shown as Compresenza candidates without implying a confirmed group assignment. Existing candidate visibility, availability, confirmation and hard restriction policies SHALL apply.

#### Scenario: Both teachers remain candidates while group is unverified
- **WHEN** Laudisa Gemma's 1CE lesson in period 2 is marked "articolazione da verificare" on 9 December and Mazzetto is linked to the same class and period
- **THEN** both Laudisa and Mazzetto are shown as Compresenza candidates for the coverage
- **AND** the articulation remains visibly unverified
- **AND** neither candidate is presented as belonging to a confirmed group

#### Scenario: Unresolved articulation does not bypass restrictions
- **WHEN** either teacher is absent or already assigned elsewhere in the period
- **THEN** that teacher cannot be assigned despite being listed as a Compresenza candidate

### Requirement: Release depends on all students in the lesson
Automatic class-out availability SHALL require all groups covered by a lesson to be out. Unknown group membership SHALL NOT by itself establish that the teacher is released or belongs to a particular group.

#### Scenario: One group out
- **WHEN** a teacher teaches the whole class and only one group is out
- **THEN** that absence alone does not make the teacher available

#### Scenario: Group lesson out
- **WHEN** a teacher teaches only an absent group and has no other commitment in that hour
- **THEN** existing automatic availability rules apply
