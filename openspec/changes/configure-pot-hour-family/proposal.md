# Proposal

## Why

Schools use different activity codes for potenziamento, but the application hard-codes inconsistent lists of those codes. Administrators need one configurable family whose members retain their own identities and behave consistently as POT hours.

## What Changes

- Let administrators explicitly mark imported hour codes as POT-family members; POT is the base and no other code is automatically enrolled. Retain independent availability, visibility and school settings.
- Preserve original codes, displaying family members as POT/ALF, POT/RIT and so on throughout the application, displays and prints.
- Apply POT behavior to family members in timetable editing, substitutions, long-term replacements and weekly availability, while retaining per-hour disabled choices and existing assignments.
- Count coverage using the underlying hour code; show POT and each subtype separately and consistently in the coverage chart and table. Compresenza is contextual when a family hour covers the same class.
- Backfill this installation's legacy CP and CA assignment types to POT and ALF once, including statistics copies and managed backups; preserve untouched copies of backups before conversion. Do not retain CP/CA compatibility logic in the application.
- Handle mixed activity codes with a visible activity warning following the existing paid-availability interaction.

## Capabilities

### New Capabilities

- `pot-hour-family`: Configurable POT family semantics, presentation, reporting and legacy conversion.

### Modified Capabilities

- `hour-types`: Persist and administer explicit family membership.
- `timetable-hour-editing`: Extend POT per-hour controls to configured family members.

## Impact

Hour-type policy and storage, timetable and appointment resolution, candidate generation, saved assignments and statistics, public/teacher displays, PDF/CSV and backups. No new dependency or performance restructuring is in scope. Deployment uses the established protected production process after isolated verification.
