# Proposal

## Why

Outstanding permit hours disappear from substitution choices after their deadline, even when staff want to recover them. Administrators need control over offering those hours with a clear warning.

## What Changes

- Add an administrator setting, disabled by default, to show and assign expired recovery hours.
- Mark a candidate whose selected recovery is expired with the existing warning treatment and “Scaduta”.
- Preserve existing assignments if the setting changes, and keep normal availability and scheduling restrictions intact.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-selection`: Allow expired permit recovery candidates and assignments when enabled, with an explicit warning.

## Impact

Administrator configuration, recovery accounting and assignment validation, candidate API and drawer, backups and focused tests. No production data migration or bulk changes to permits.
