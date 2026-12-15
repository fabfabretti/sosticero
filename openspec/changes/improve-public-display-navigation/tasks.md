# Tasks

## 1. Publication change metadata

- [x] 1.1 Compare each candidate campus snapshot against its verified same-day predecessor and retain daily lesson flags; verify baseline, additions, changed fields, unchanged republishing, removals, ordering, duplicates and Rome-day reset with focused tests.
- [x] 1.2 Integrate flags into pending/committed publication and compatibility handling; verify failure, uncertain activation/reconciliation, legacy snapshots, scheduled publishing and other-campus preservation with publication tests.
- [x] 1.3 Document daily labels, legacy baseline and publication timing in display publication documentation; verify the instructions match both publication modes.

## 2. Display navigation and freshness

- [x] 2.1 Implement arrow and accessible touch navigation with wrapping and a renewed 15-second hold; verify repeated actions, manual countdown, explicit/focus pause, single-page behavior and refresh using focused frontend tests.
- [x] 2.2 Show updating relative age and render teacher/lesson NUOVO metadata with a consistent accent; verify time progression, invalid timestamps, stale warnings and older snapshots in frontend tests.
- [x] 2.3 Add the experimental instructions card and responsive layout, including phone address and signature reminder; verify measured pagination, schedule notes, readable controls and reduced-motion behavior in frontend tests and browser checks.

## 3. Integration and release

- [x] 3.1 Run focused backend and frontend regression tests and production builds; resolve failures and record the results.
- [x] 3.2 Build a uniquely named isolated testing Compose project with a temporary data directory; verify its mount, allocated port, testing endpoint and ribbon before exercising synthetic multi-page and publication scenarios, then stop only that project.
- [x] 3.3 Verify monitor and phone layouts, navigation, age and persistent labels using isolated synthetic data; confirm no clipped content and document any limitations.
- [x] 3.4 Deploy the verified feature with `./scripts/deploy.sh`, then verify the release and production environment using read-only checks; document that the hosted shell changes on a subsequent authorized publication.
