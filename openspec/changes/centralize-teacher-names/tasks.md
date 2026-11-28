# Tasks

## 1. Canonical names and migration

- [x] 1.1 Implement validated canonical names keyed by teacher ID and atomic legacy override migration; verify full labels, historical IDs, invalid data, stable linked records, and repeated startup with isolated database tests.
- [x] 1.2 Integrate canonical names into timetable imports and all teacher presentation and matching paths; verify new IDs receive source names, existing names survive reimport, and ambiguous Inbox matches require selection.
- [x] 1.3 Version archive export and restore, including legacy overrides and missing-override compatibility; verify round trips, malformed and incompatible archives, atomic failure, and no reapplication over later edits.

## 2. Administration and Orari

- [x] 2.1 Add administrator-only name editing for imported and managed teachers with validation and stale-write protection; verify authorization, concurrent edits, and identity preservation in API and UI tests.
- [x] 2.2 Remove Orari name editing, its endpoint, override-specific fields, presentation and unused styles; verify the control is absent, the former endpoint cannot change data, and canonical labels appear once.
- [x] 2.3 Update API and user documentation and replace obsolete name-override tests; verify documented behavior matches the new API and UI.

## 3. Integration and release

- [x] 3.1 Run relevant backend and frontend checks and verify end-to-end behavior on a uniquely named isolated testing Compose project, including mount, allocated port, testing environment and ribbon; stop only that project afterward.
- [x] 3.2 Deploy with `./scripts/deploy.sh` and verify the deployed release and mount using read-only checks; report any deployment or verification failure.
