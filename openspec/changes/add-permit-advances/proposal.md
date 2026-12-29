# Proposal

## Why

The office cannot track extra substitution hours worked before a particular permit is identified or apply them transparently when that permit is recorded.

## What Changes

- Add Anticipo permesso as an explicit manual substitution type, separate from free, paid and RP assignments.
- Show available advances per teacher in Permessi and optionally apply a chosen number to a dated permit, with an oldest-first preview and persistent recovery details.
- Protect reconciled assignments and permit capacity, including concurrent edits and portable backups.
- Preserve the existing RP flow, including recovery before an already recorded future permit.

## Capabilities

### New Capabilities

- `permit-advances`: Explicit advance assignments, their availability and reconciliation to dated permits.

### Modified Capabilities

- `permessi`: Include linked advances in recovery accounting, permit editing and reporting.

## Impact

Manual assignment and permit interfaces, assignment validation and lifecycle, recovery ledger, shared editing, data import/export and backups, reports and related tests. No new dependency is anticipated.
