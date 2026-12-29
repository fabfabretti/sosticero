# Tasks

## 1. Assignment and ledger

- [x] 1.1 Add an explicit manual advance assignment type and preserve it on edits; verify manual assignment API tests cover free, paid, advance and existing RP behavior.
- [x] 1.2 Extend the recovery ledger and API with available and linked advances, combined capacity and deterministic eligibility; verify same-day, future-scheduled, cross-campus, mixed recovery and existing pre-permit RP cases with focused tests.
- [x] 1.3 Save and release advance links atomically with permit creation and editing; verify stale previews, competing requests, omitted fields and capacity conflicts leave data intact and preserve drafts.
- [x] 1.4 Protect linked advances across direct assignment edits, deletion, replacement and indirect bulk/removal paths; verify each path rejects invalidation and identifies the linked permit.
- [x] 1.5 Extend initialization, archive validation and backup compatibility; test legacy data, round trips, duplicates, dangling references, wrong teachers, invalid dates and over-allocation.

## 2. Interface and reporting

- [x] 2.1 Add the advance choice to the manual assignment dialog and display its saved type; verify selection, reopening and accessibility with focused frontend tests.
- [x] 2.2 Add the available-advances section and optional count/preview for new and edited permits, including scheduled labels and explicit unlinking; verify responsive behavior, existing links and conflict feedback with frontend tests.
- [x] 2.3 Include labelled advance details in the register and printable/PDF report; verify mixed recovery accounting and report output with focused tests.
- [x] 2.4 Update relevant user documentation and shared design guidance if a shared interface pattern changes; verify the documented flow matches the implemented controls.

## 3. Integration and deployment

- [x] 3.1 Run focused backend and frontend suites, production build and isolated testing-container/browser checks covering the complete workflow and existing RP behavior; stop the test project afterward.
- [x] 3.2 Deploy with ./scripts/deploy.sh and verify the release with read-only checks, reporting any pre-existing working-tree changes included in the release.
