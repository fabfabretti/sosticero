# Tasks

## 1. Establish safe scope and baseline

- [ ] 1.1 Audit every `save_state` caller and independent reconciliation path, record affected notice dates and dependencies, and verify `dis`, future/range entries, Inbox, moved permits, recurring paid availability and finance cases are covered.
- [ ] 1.2 Build a representative isolated fixture with historical assignments and notices, including stale metadata; record baseline full-state results and single/multi-day save plus refresh timings.

## 2. Scope reconciliation safely

- [ ] 2.1 Separate notice-affected dates from statistics dates, retaining a full sweep for unknown or unproven scopes; verify affected dates and conservative fallback with focused tests.
- [ ] 2.2 Pass correct notice dates for absences, class absences, availability, Inbox, permit moves and assignments; test affected, unrelated, historical, future and multi-day notice status and confirm unrelated timetables are not resolved.
- [ ] 2.3 Avoid timetable resolution for days with no saved notice metadata; verify identical reconciliation results and preserve broad timetable/staffing/restore paths.
- [ ] 2.4 Compare complete baseline and optimized state, statistics and attachment references across representative sequences, including pre-existing stale notices; retain safe broad handling where equivalence fails.
- [ ] 2.5 Verify stale concurrency conflicts and injected transaction failure leave state, statistics, notices and attachments consistent and rolled back.

## 3. Integration and deployment

- [ ] 3.1 Run relevant backend regression tests and an isolated `compose.testing.yaml` build and behavioral check, including the testing environment and ribbon; stop only the isolated project afterward.
- [ ] 3.2 Measure equivalent before/after single-day and multi-day saves and day refresh, and report fixture size, timings and limitations.
- [ ] 3.3 Deploy using `./scripts/deploy.sh`, then verify the release with read-only checks and record the result; do not make production behavioral writes.
