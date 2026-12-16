# Tasks

## 1. Manual balance attribution

- [x] 1.1 Add creator identity to manual balance creation, reads, edits and deletion using dated-permit conventions; verify creator preservation, current-name resolution and fallback with focused backend tests.
- [x] 1.2 Extend archive, backup, validation and legacy compatibility for creator metadata; verify round trips, missing authors and malformed references with isolated-data tests.
- [x] 1.3 Implement and test a targeted, idempotent installation backfill for the verified Fabiola Fabretti account ID, including missing/ambiguous identity and pre-existing author cases, without changing hours or recoveries.

## 2. Register and report

- [x] 2.1 Add independent teacher, creator and status controls, counts and reset actions using shared code where useful; verify combined filters, empty states, historical identities and pagination in focused frontend tests.
- [x] 2.2 Reuse the completed-row presentation for manual balances and combine permit date and hours in the dated table, with days remaining beside outstanding hours; verify styling, missing dates and accessible sorting in frontend tests.
- [x] 2.3 Apply each section's filters to the full unpaginated report and show active filters and empty sections in preview and PDF; verify both output paths with focused tests.

## 3. Integration and deployment

- [x] 3.1 Run focused backend and frontend checks and production build; verify both sections and report in the isolated testing project, including narrow-screen layout and the TESTING indicator, then stop that project.
- [x] 3.2 Verify the production account identity read-only, deploy with the required snapshot and targeted attribution, and verify the release and attribution with read-only checks; report any unresolved failure.
