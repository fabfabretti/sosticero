# Tasks

## 1. Dependency updates

- [ ] 1.1 Update React Router and Vite within their current major versions and resolve DOMPurify through jsPDF; verify the installed tree meets the fixed-version targets.
- [ ] 1.2 Run `npm audit` and `npm audit --omit=dev`; verify the identified advisories are resolved and report any remaining findings and their applicability.
- [ ] 1.3 Run the frontend test suite and production build; verify navigation, PDF-related tests and both application and publication builds pass.

## 2. Integration and deployment

- [ ] 2.1 Build the isolated testing container and verify its mount, allocated port and testing mode; check navigation, representative PDF export and public display behavior, then stop the test project.
- [ ] 2.2 Deploy with `./scripts/deploy.sh` and verify the release using its read-only checks; report that the hosted display receives assets on its next authorized publication.
