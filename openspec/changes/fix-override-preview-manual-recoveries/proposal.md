# Proposal

## Why

Timetable override previews fail when manual permit recoveries exist because a permit identifier is interpreted as a date. The error appears far from the active editor, making the failed save difficult to understand.

## What Changes

- Select impact dates from date-indexed operational records while retaining relevant assignment and permit checks.
- Show preview and save errors beside the active timetable editor and retain the draft on failure.
- Verify the shared date selection and its callers, including existing assignments, articulations and manual recoveries, on isolated data.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timetable-hour-editing`: Saving remains available with manual recovery records, and failures are visible beside the active draft.

## Impact

Timetable impact date selection and its consumers, Orari editor feedback, and focused backend and frontend verification. No database migration or production data edits are intended.
