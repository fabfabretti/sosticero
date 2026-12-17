# Design

## Context

The current lockfile resolves React Router 8.4.0, DOMPurify 3.4.17 via jsPDF, and Vite 6.4.4. The app uses client-side HashRouter; Vite is used to build static assets. The audit identifies vulnerabilities, but installed versions alone do not prove the application exposes the relevant paths.

## Goals / Non-Goals

**Goals:** Resolve the identified advisories with compatible upgrades and preserve existing navigation, PDF and display behavior.

**Non-Goals:** A broad dependency overhaul, a router migration, new product behavior, or a general security audit.

## Decisions

- Refresh the lockfile and direct dependency ranges as appropriate to resolve React Router to at least 8.5.1 and Vite to at least 6.4.6 within their current major versions. Re-run the audit at implementation time because advisory data may change.
- Resolve jsPDF's DOMPurify to at least 3.5.0 through its compatible dependency range where possible; use a targeted override only if needed and document why. Verify the actual installed tree rather than assuming a manifest range guarantees the resolution.
- Run the frontend suite, both Vite builds, and focused navigation, public display and PDF checks. Use an isolated testing container for behavioral verification according to project instructions. Do not test by changing production data.
- Deploy with the existing script after verification. Hosted display assets update on the next authorized publication; do not publish snapshots merely to test the dependency update.

## Risks / Trade-offs

- [Dependency updates may alter routing, PDF generation or build output] → Exercise affected flows and both builds before deployment.
- [New advisories or incompatible transitive constraints appear] → Report remaining findings and resolve within scope; pause if an unrelated major upgrade is required.
- [Audit severity may not correspond to actual exposure] → Record versions and applicability evidence without claiming an exploit or that the app is unaffected solely from package metadata.

## Migration Plan

No data migration is planned. Use the normal deployment script and its read-only release checks; follow the existing recovery procedure if deployment fails.
