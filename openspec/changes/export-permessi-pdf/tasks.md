# Tasks

## 1. Complete report data and PDF

- [x] 1.1 Project a consistent unfiltered snapshot of dated permits and manual balances with their displayed identities, sites, recovery history and status; verify multiple authors, pages, retired teachers, absent optional values and both recovery types in focused tests.
- [x] 1.2 Generate the printable PDF with separate sections, wrapped and continued content, repeated headings and page numbers; verify extracted content and visually inspect rendered pages with long recovery notes and multi-page records.

## 2. Permessi integration

- [x] 2.1 Add a clearly labelled full-register download with loading, save, empty and error handling; verify filters, pagination, sorting and unsaved drafts do not restrict or alter the saved export, and generation causes no writes; verify controls and feedback match existing application patterns across supported themes, keyboard use and narrow layouts.
- [x] 2.2 Document the export and its scope in the existing user documentation; verify frontend tests and production build pass.

## 3. Integration and deployment

- [x] 3.1 Rebuild and verify the feature in an isolated `compose.testing.yaml` project using a temporary database, confirming the testing environment and ribbon before creating test data; stop only that project afterward.
- [x] 3.2 Deploy with `./scripts/deploy.sh` and verify the deployed release using read-only checks, following the repository deployment instructions.
