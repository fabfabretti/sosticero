# Tasks

## 1. Configuration and recovery accounting

- [x] 1.1 Add persistent, default-off administrator configuration and verify authorization, restart and backup round trips with focused tests.
- [x] 1.2 Implement permit selection and persisted authorization for expired recoveries; test normal-first ordering, expiry boundaries, concurrent consumption, policy changes and archive validation.
- [x] 1.3 Check all recovery eligibility callers, including availability statistics, and verify consistent documented behavior with focused tests.

## 2. Candidate interface

- [x] 2.1 Add the configuration control and candidate warning using existing styling; verify settings and candidate rendering with frontend tests.
- [x] 2.2 Verify candidate selection, assignment, reload and removal in an isolated testing project, including disabled setting and hard restrictions.

## 3. Release

- [x] 3.1 Run focused backend and frontend tests and builds; document the setting and rollback limitation.
- [x] 3.2 Deploy with the prescribed script and verify the release using read-only checks; record any existing working-tree changes included in the release.
