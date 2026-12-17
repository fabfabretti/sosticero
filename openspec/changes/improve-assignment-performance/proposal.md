# Proposal

## Why

Adding or removing an assignment takes several seconds in use. Profiling a representative database copy found repeated timetable construction, historical notice reconciliation and repeated history reads; the measured backend time does not explain the complete browser delay.

## What Changes

- Measure save, refresh, transfer and rendering separately on isolated representative data, then improve the measured bottlenecks in independently reviewable stages.
- Scope campus-notice reconciliation to affected dates where justified, preserving grouped notice behavior and handling broader changes safely.
- Reuse request-local data and calculations where measurements justify it, preserving conflict checks, transaction boundaries and operational records.
- Review each proposed source change with the user before implementation and verify each stage before deployment.
- Reassess storage or frontend changes only if later measurements justify them; no migration is assumed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Existing assignment, campus communication, concurrency and backup behavior remains the contract.

## Impact

Potentially backend assignment, save, timetable, notice and concurrency paths, and day refresh; frontend changes only if measured. Tests and isolated profiling tooling may be updated. Coordinate with the existing `optimize-campus-notice-reconciliation` change; do not implement its work twice.
