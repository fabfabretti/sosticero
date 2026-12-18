# Tasks

## 1. Family configuration

- [x] 1.1 Add explicit family membership and central predicates/formatting, preserving independent policies and colors; test legacy defaults, arbitrary school codes, concurrency and no automatic subtype membership.
- [x] 1.2 Add the administrator control and accessible POT/subtype labels; test add/remove, policy independence, keyboard access and small-screen layout.
- [x] 1.3 Extend validation, import/export and backup policy round trips; test invalid values, legacy missing fields and atomic failure.

## 2. Migration and saved records

- [x] 2.1 Inventory CP/CA in operational state, statistics, correction evidence and managed backups; document externally stored backups outside conversion scope and verify representative fixtures.
- [x] 2.2 Prepare and test a one-time CP→POT and CA→ALF backfill for the operational database and managed backups, with untouched verified backup copies retained first; test atomic failure, both copies, integrity and unrelated field preservation without adding application compatibility logic.
- [x] 2.3 Preserve saved assignments across family changes and subsequent revalidation while retaining real conflict checks; test adding/removing arbitrary family codes, timetable edits and independent conflicts.

## 3. Operations and displays

- [x] 3.1 Apply configured family semantics to class commitments, substitution candidates, recovery context and per-hour timetable controls; test same/different class, disabled hours and unrelated activities.
- [x] 3.2 Extend long-term replacement default exclusion to the family while preserving explicit activity choices; test existing and new appointments and family changes.
- [x] 3.3 Handle mixed-code hours without losing codes or relaxing activity policies; test paid-style activity warnings, UTC overlap and single counting.
- [x] 3.4 Use original hour codes for new family coverage and shared current-policy labels throughout Supplenze, teacher views, monitor and PDF/CSV; test POT/ALF, removed membership, same-class context and ordinary compresenza.

## 4. Statistics and integration

- [x] 4.1 Use configured family membership for weekly availability totals and enabled counts; test disabled/class-associated/mixed hours, campuses, unknown sites and each teacher-hour counted once.
- [x] 4.2 Render separate matching coverage categories in graph, table, CSV and print using current family labels; test old migrated and new assignments before and after membership changes.
- [x] 4.3 Document administration, changed labels, long-term inheritance and migration/restore behavior; verify instructions match implemented UI.
- [x] 4.4 Run focused backend/frontend regression and builds, verify synthetic interactions on a uniquely isolated testing project including its mount, allocated port, testing endpoint and ribbon, and stop that project.
- [x] 4.5 Coordinate the authorized one-time production and managed-backup backfill with protected recovery copies and the project deployment script; verify converted backups and the deployed release, report pre-existing working-tree changes and never use production behavioral tests.
