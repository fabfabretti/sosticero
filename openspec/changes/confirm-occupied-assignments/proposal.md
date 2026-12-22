# Proposal

## Why

Occupied teachers, often scheduled for POT, can be assigned exceptionally but their communication and acceptance cannot be tracked like other substitution requests. Office staff need to request and record their agreement, including for assignments already saved.

## What Changes

- Show Comunicato and Accettata controls and a copyable request for exceptional occupied assignments, including existing assignments identifiable as exceptional. Unrecorded statuses start unset.
- Keep the existing explicit confirmation before an occupied teacher is assigned, and retain existing assignment restrictions and campus permissions.
- Match the wording of existing substitution requests, including date, period, class, room, campus, teacher and sender. Mention the scheduled activity when reliably available; otherwise omit it.
- Copying a request does not change either status. Existing assignments, unrelated confirmation workflows and records remain intact.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-selection`: Track communication and acceptance for exceptional occupied assignments and provide a copyable request.

## Impact

The substitution row interface, assignment status API, persistence and backup validation, and confirmation projections require coordinated changes and focused regression checks. Existing exceptional flags support identifying saved assignments, subject to verification of historical records. No new dependency is expected.
