# Tasks

## 1. Safe cleanup first

- [x] 1.1 Implement and test a read-only retention inventory using fixed UTC age boundaries, ISO weeks, minimum two, special/incomplete/future preservation and allocated-size totals; cover boundary dates and unexpected files with disposable fixtures.
- [x] 1.2 Inventory atlante under the deployment lock, produce an exact retained/deletion manifest and estimated savings, and verify retained archive checksums and recorded metadata; original images are not required by the revised compatibility requirement.
- [x] 1.3 Present the exact deletion manifest for approval; revalidate under the lock, delete only approved candidates, and verify remaining entries and reclaimed space (141 directories, approximately 30.61 GiB).

## 2. Separate and configure storage

- [x] 2.1 Update full-installation snapshots to exclude historical database backups while preserving current installation data; test checksums and disposable restores of new and representative legacy formats with current application code.
- [x] 2.2 Configure `database/` and `deployments/` under a private Compose-selected root, with read-write application access to database backups and read-only access to deployment backups; test mount identity, permissions, missing, wrong and full destinations.
- [x] 2.3 Preserve database-backup listing, manual backups, safety copies and restores at the new location; test migration with copies, existing backup visibility, safety-backup failure and isolated restore.
- [x] 2.4 Document the directory layout, retention, recovery, mount setup, permissions and copy-verify cutover procedure; verify the instructions against disposable resources and retain original files pending reviewed cleanup.

## 3. Administrator management and scheduling

- [x] 3.1 Implement administrator-controlled disabled/daily/weekly database schedules in Europe/Rome with duplicate-run protection, downtime behavior, and visible success/failure; test schedules, concurrency and restart.
- [x] 3.2 Add administrator backup management preserving existing create/list/restore flows and read-only full-installation count, size and most-recent summary calculated from the backup directory; test authorization and inaccessible-directory behavior.
- [x] 3.3 Add combined usage, available disk space and configurable GB warning target with near/exceeded navigation badges; test unavailable space, warning thresholds, and that warnings neither delete nor block backups.
- [x] 3.4 Add a clearly unavailable Google Drive section without credential or upload controls; verify accessible copy and responsive layout.

## 4. Ongoing retention and release

- [x] 4.1 Integrate retention after a verified deployment and snapshot only; test deployment failure, incomplete entries, concurrent locking and deletion failures using disposable fixtures.
- [x] 4.2 Rehearse coordinated server Compose configuration and migration, unavailable external mount and legacy/full restore to an empty isolated location with current code; document compatibility and rollback boundaries.
- [x] 4.3 Run focused backend and deployment tests, isolated container checks, and deploy using the authorized workflow; verify the production mount and release with read-only checks and record any included existing working-tree changes.

## 5. Backup controls refinement

- [x] 5.1 Add configurable daily, weekly and monthly retention with a stale-safe deletion preview, confirmed manual deletion, and automatic backup switch; verify safety backups remain available and concurrent operations are serialized.
- [x] 5.2 Consolidate and clarify backup controls, show compact backup history and a themed storage breakdown; verify the preview and responsive layout with isolated data.
- [x] 5.3 Run focused regression checks, deploy the update, and verify the release with read-only checks.
