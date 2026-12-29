# Tasks

## 1. Closure data and conflict protection

- [x] 1.1 Add validated, concurrent-safe dated campus/period closure storage with empty legacy defaults and backup/restore support; verify round trips and authorization with focused tests.
- [x] 1.2 Implement transactional overlap detection for assignments requiring acceptance or communication and uncertain campuses, on past and future dates, and free ordinary assignments on save; verify warnings and atomic changes.
- [x] 1.3 Allow absences spanning closed periods while preventing assignments in closed periods; verify absence and assignment entry behavior.

## 2. Operational calculations

- [x] 2.1 Apply campus-aware closures to effective absences, continuous absences, substitution demand and availability; test partial days, both campuses and cross-campus teachers.
- [x] 2.2 Refresh affected historical facts and all relevant totals, including direct assignment and paid consumers; test closure removal, existing data preservation and reconciliation.

## 3. Administration

- [x] 3.1 Add closure management to configuration using shared design patterns, including whole-day selection, campus selection and actionable conflict feedback; verify desktop and mobile interactions and administrator access.
- [x] 3.2 Document closure setup and conflict handling; verify the known December example can be entered without automatically modifying production data.
- [x] 3.3 Show existing warning icons for permit periods overlapping the teacher's closed campus, in entry and register; verify the stored permit and balance remain unchanged.

## 4. Integration

- [x] 4.1 Run focused backend and frontend tests and build, then verify the isolated testing container, its testing indicator and representative closure scenarios; stop the test project afterward.
- [x] 4.2 Deploy the verified feature with the prescribed script and verify the release using read-only checks; report any existing uncommitted changes included in deployment.
