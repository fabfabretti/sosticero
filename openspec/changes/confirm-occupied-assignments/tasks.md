# Tasks

## 1. Assignment confirmation lifecycle

- [x] 1.1 Extend occupied-assignment eligibility, status updates and confirmation projections using recorded exceptional classification; verify new and existing assignments, authorization and existing RP/paid/campus behaviors with focused backend tests.
- [x] 1.2 Preserve exception and statuses on unchanged saves, clear them on replacement, and support backup validation and restore; verify lifecycle, stale updates and archive round trips with focused tests.

## 2. Request controls

- [x] 2.1 Show occupied-assignment controls without duplicating existing workflows; verify status toggling, permissions and previously saved records with focused frontend tests.
- [x] 2.2 Add the copyable request using the agreed wording and reliable activity information; test POT, missing activity, room and campus, clipboard failure and unchanged statuses.

## 3. Integration and release

- [x] 3.1 Run focused backend and frontend checks and production build; verify an isolated testing container and browser flow with synthetic occupied assignments and confirm the test project is stopped.
- [x] 3.2 If accessible, inspect December 23 examples read-only for recorded exceptional flags; report any records that cannot be identified without guessing.
- [x] 3.3 Deploy using the project's deployment script and verify the release with read-only checks; report any existing working-tree changes included in the release.
