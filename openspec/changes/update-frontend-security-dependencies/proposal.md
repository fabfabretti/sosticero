# Proposal

## Why

The frontend dependency audit reports security advisories in React Router, DOMPurify and Vite. Patched versions are available, while applicability of the reported attack paths to this application is not established.

## What Changes

- Update the affected packages to compatible fixed versions and refresh the lockfile without an unrelated major-version upgrade.
- Recheck audit findings and verify frontend navigation, PDF exports and both production builds.
- Deploy the verified application using the established procedure and read-only release checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is dependency maintenance without a planned change to application behavior; specs are deliberately skipped.

## Impact

Frontend dependency manifests and lockfile, both application and public-display builds, and related regression checks. Existing runtime behavior and data should be preserved.
