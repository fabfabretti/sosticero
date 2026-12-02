# Tasks

## 1. Impact dates and override saving

- [x] 1.1 Reproduce the permit-ID date parsing failure with representative manual recovery state in an isolated test; verify the test fails for the reported cause before the fix.
- [x] 1.2 Audit the state schema and all `timetables.dates` callers, then select explicitly date-keyed fields; verify tests include dated records without statistics and exclude permit IDs and other non-date keys.
- [x] 1.3 Verify override preview and save with manual recoveries, existing permit-linked assignments and articulation data; confirm records and conflict review are preserved and stale preview protections still work.
- [x] 1.4 Exercise the shared helper's timetable import, staffing, articulation, student-group and reception callers with representative state; verify relevant impact dates remain included.

## 2. Editor feedback

- [x] 2.1 Place override preview and save errors beside the active teacher's editor; verify frontend tests cover both failures, retained cells and dates, and no duplicate announcement.
- [x] 2.2 Verify successful save followed by refresh failure remains clearly distinguished from an unsaved draft, and unrelated page errors remain visible.

## 3. Integration and deployment

- [x] 3.1 Run focused backend and frontend suites and the production frontend build; verify results and preserve unrelated existing worktree changes.
- [x] 3.2 Rebuild and exercise the standalone isolated testing project with a unique project and temporary data directory; inspect mount, allocated port, testing API and ribbon, verify a complete override save, then stop only that project.
- [x] 3.3 Deploy using `./scripts/deploy.sh` and verify the release and production mount using read-only checks; do not make test edits to production data.
