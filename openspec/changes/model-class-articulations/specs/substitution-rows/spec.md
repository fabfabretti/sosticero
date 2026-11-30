# Spec Delta

## ADDED Requirements

### Requirement: Group-specific coverage
Substitution rows SHALL distinguish separate articulation groups in the same class and period. Co-absences SHALL merge only when their effective student scope is the same and existing co-teaching conditions hold; an unresolved scope SHALL NOT be silently merged with a specific group.

#### Scenario: Language teacher absent
- **WHEN** Ferron is absent from 1CE [tedesco]
- **THEN** the uncovered row identifies Ferron and 1CE [tedesco]

#### Scenario: Both group teachers absent
- **WHEN** the French and German teachers are both absent in their simultaneous group lessons
- **THEN** the system creates separate rows for the two groups

### Requirement: Preserve prior assignments when group scope changes
Adding or changing group associations SHALL preserve existing saved substitutions and flag assignments whose row identity or scope no longer matches for review rather than silently transferring or deleting them.

#### Scenario: Previously saved row
- **WHEN** a whole-class row with a saved assignment becomes a group-specific row
- **THEN** the saved assignment remains available for review and is not automatically reassigned

### Requirement: Coverage for present groups
A coverage row SHALL identify the remaining present groups of the absent teacher’s lesson after applying class and group absences for that period. An unresolved lesson scope SHALL remain visible for review rather than being treated as empty.

#### Scenario: Whole-class lesson with one group absent
- **WHEN** the teacher of a whole-class lesson is absent and only the French group is absent
- **THEN** the coverage row identifies the remaining German group

#### Scenario: All groups absent
- **WHEN** all groups covered by an absent teacher’s lesson are absent
- **THEN** no coverage row is created for that lesson

### Requirement: Shared lesson needs one cover
A shared lesson SHALL produce one coverage commitment for its present participating classes and groups, without double-counting the absent teacher or requiring duplicate assignments.

#### Scenario: Shared French teacher absent
- **WHEN** Mazzetto is absent during the French lesson shared by 2BE and 2CE
- **THEN** one coverage row names both French groups and can be assigned once

#### Scenario: One group is away
- **WHEN** only 2BE [francese] is absent
- **THEN** the teacher remains committed to 2CE [francese]
