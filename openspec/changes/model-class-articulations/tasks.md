# Tasks

## 1. Group data and effective timetable

- [x] 1.1 Implement validated stable group identities, dated lesson scopes and effective resolution, retaining existing class behavior; verify unit tests for whole, group, unknown and invalid references.
- [x] 1.2 Integrate dated overrides and later imports, preserving compatible scopes and flagging incompatible mappings; test moves, replacements, conflicts and historical dates.
- [x] 1.3 Add group configuration and lesson-scope editing using existing UI patterns, with unknown support scope and room evidence; verify keyboard use, validation and persistence.
- [x] 1.4 Extend portable archives and restoration for group data and legacy records; test round trips, malformed references and atomic failure, and document rollback limits.

## 2. Daily operations

- [x] 2.1 Extend class absence selection, storage and display to groups and parent classes; test partial hours, overlapping selections, removal and reload.
- [x] 2.2 Apply shared scope evaluation to class-out, availability and entry/exit calculations; test whole, individual, all-group, unknown and mixed-hour cases, including an absent teacher in a whole-class lesson with only one group present.
- [x] 2.3 Generate separate group coverage rows and preserve orphaned assignments for review; test simultaneous absences, same-group co-teaching and historical keys.
- [x] 2.4 Add other-group candidate labelling and policy-based eligibility; test the Ferron/Gibellini case, same-group support, absent and double-booked teachers, campus and exceptional rules.
- [x] 2.5 Show both labelled articulation entries with their teachers and rooms in the same Orari class cell, and show consistent group names in daily views and relevant exports; verify representative views and document staff workflows and uncertainty.

## 3. Integrated verification

- [x] 3.1 Exercise French/German and 4AE/4RIM examples on isolated test data, including unknown support and class-out scenarios; verify relevant existing backend and frontend checks pass.
- [x] 3.2 Verify the seven user-confirmed language pairs against the applicable timetable and configure them, leaving unconfirmed support associations unset; inspect the resulting group scopes and affected records.
- [x] 3.3 Rebuild and verify the isolated testing project and ribbon, deploy the authorized feature with the established script, and verify the release read-only; never change production operational records for testing.

## 4. Shared lessons across classes

- [x] 4.1 Model dated participation of whole classes and named articulations in one existing lesson, retaining imported source evidence and conflicts.
- [x] 4.2 Treat a shared lesson as one coverage commitment, including partial absences, candidates, entry/exit, statistics, archives and existing assignment review.
- [x] 4.3 Enable the office to associate a lesson from another class and view it in each participating class's timetable.
- [x] 4.4 Test isolated realistic data, configure the confirmed 2CE and 5BE groups and all four shared French lessons, deploy and verify read-only.
