# Tasks

## 1. Candidate facts and paid counts

- [x] 1.1 Expose distinct candidate warning facts while retaining existing callers and eligibility; verify mixed activities, reception, disabled hours and cross-campus cases with focused backend tests.
- [x] 1.2 Count accepted paid assignments once from request-local state and use the count for candidate ordering without changing paid reports or adding requests; test missing/false acceptance, future dates, ties, consultation and selected-candidate validation.

## 2. Drawer presentation

- [x] 2.1 Reorganize teacher entries, scope strikethrough to blocked names, show reasons and affinity badges, and preserve accessible keyboard and read-only behavior; verify focused frontend tests.
- [x] 2.2 Show distinct warnings including disabled POT and other-campus ITP; retain exceptional confirmation, RP details and special/consultation options; verify focused frontend tests.
- [x] 2.3 Display all workload counts with accepted paid counts and tied minimum stars only on paid options; test blocked and exceptional candidates and themes.

## 3. Integrated verification and release

- [x] 3.1 Run focused backend and frontend suites and production build; verify no extra data requests are introduced.
- [x] 3.2 Build a unique isolated testing project, verify its mount, allocated port and testing environment, and inspect drawer behavior on desktop/mobile and both themes; stop the project afterward.
- [x] 3.3 Deploy using `./scripts/deploy.sh` and verify the release with read-only checks, reporting any existing working-tree changes included in deployment.
