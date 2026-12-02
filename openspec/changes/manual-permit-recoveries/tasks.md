# Tasks

## 1. Recovery accounting and persistence

- [x] 1.1 Add portable manual recovery metadata keyed to dated permit identity, initialize legacy data safely and validate notes, references and combined capacity; verify legacy and invalid archive cases with backend tests.
- [x] 1.2 Include manual entries in ledger summaries, balances, eligibility and edit protections without changing linked RP assignments; test mixed, expired, removal and over-recovery cases.
- [x] 1.3 Save manual entries atomically with permit edits and protect against concurrent edits and assignments, preserving omitted fields for older clients; test stale saves and unchanged existing records.
- [x] 1.4 Verify backup and archive round trips preserve notes and links; document the permit API changes where appropriate.

## 2. Permit interface

- [x] 2.1 Add accessible manual recovery slots and per-entry notes to permit editing, retaining drafts on failed saves; exercise creation, correction, removal and conflict behavior in frontend tests.
- [x] 2.2 Show manual entries and notes distinctly in recovery details, alongside unchanged RP details and updated balances; verify mixed and expired records in frontend tests and build.

## 3. Integration and deployment

- [x] 3.1 Run focused backend and frontend tests and verify the feature using the isolated testing Compose project, including its testing environment and ribbon; stop only that project afterward.
- [x] 3.2 Deploy with `./scripts/deploy.sh` and verify the deployed release using read-only checks.
