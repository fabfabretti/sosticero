# Proposal

## Why

A class can split into groups taught by different teachers, but treating every lesson as belonging to the entire class hides which students need coverage and which are absent. This affects language splits today and the confirmed 4AE/4RIM articulation.

## What Changes

- Model named articulations of a class and associate lessons with the whole class or specific groups; retain ordinary classes unchanged.
- Make groups selectable in Assente, with parent and group absences affecting only the appropriate students and teacher availability.
- Generate group-specific substitution rows and identify a teacher teaching another group of the same class as compresenza articolazione, preserving existing safeguards.
- Allow staff to establish and review group assignments, including support hours; use room matches only as review evidence.
- Support an initial rollout of the seven French/German group pairs confirmed by the user. Support 4AE/4RIM in the model without preconfiguring it.

## Capabilities

### New Capabilities
- `class-articulations`: Named class groups, effective lesson associations and their maintenance.

### Modified Capabilities
- `absence-entry`: Select whole classes or individual groups and apply their absence scope.
- `candidate-selection`: Recognize another group's teacher and release teachers only when all their scheduled students are out.
- `substitution-rows`: Identify coverage by class group while retaining and reviewing historical assignments.

## Impact

Timetable import and effective dated overrides, class-out handling, substitution eligibility and rows, frontend class selectors and timetable views, exports and archive compatibility are affected. Existing records must be preserved; production group configuration requires verified school data. No student registry or new infrastructure is needed.

## Confirmed language groups

| Class | Francese | Tedesco |
|---|---|---|
| 1CE | Gibellini | Ferron |
| 2BE | Mazzetto | Zaghi |
| 3AE | Gibellini | Corrà |
| 3BE | Mazzetto | Zaghi |
| 3CE | Mazzetto | Zaghi |
| 4BE | Mazzetto | Zaghi |
| 5CE | Mazzetto | Ferron |

In Orari → Classi, simultaneous groups appear as separately labelled entries inside the same class/period cell.
