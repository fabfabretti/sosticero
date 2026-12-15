# Proposal

## Why

Saving an absence currently resolves the timetable for every date with assignments to reconcile campus notices. On the application server this historical sweep took approximately 2.2 seconds in a read-only in-memory measurement, although only six of 54 dates had saved notices. The cost grows with accumulated history.

## What Changes

- Reconcile notices for all dates actually affected by each operational change, without resolving unrelated dates.
- Preserve wider reconciliation for timetable, staffing and other changes whose effects span dates; retain a conservative full sweep where affected dates cannot be proven complete.
- Preserve notice behavior, transactional integrity, conflict protection and existing records. No schema or migration changes are planned.
- Measure end-to-end save and refresh performance on isolated representative data and compare with the current implementation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is an implementation optimization; existing `availability-campus-communication` requirements, including invalidation and preservation of notice status, remain unchanged. Specs are skipped because no requirement changes.

## Impact

Backend state saving and its callers, campus notice reconciliation, and targeted regression and performance checks. No API, frontend, database schema, deployment configuration or data format changes are intended.
