# Proposal

## Why

Teacher names currently have a separate Orari override editor and presentation layer, leaving multiple labels for the same stable identity. Centralizing edits in Administration makes the teacher's name consistent throughout the application.

## What Changes

- Migrate each existing override to one canonical teacher name equal to its full displayed label, `name (originalName)`, preserving the teacher ID and linked operational records.
- Provide teacher name editing in Administration for imported and managed teachers, with access restricted to administrators.
- Remove the name editor and override presentation from Orari and retire the associated write API.
- Preserve canonical names across timetable imports and handle legacy backup restoration safely; update matching, exports, tests, and documentation accordingly.
- **BREAKING**: The Orari name-edit endpoint and override-specific response fields are removed; old override aliases are no longer independent teacher names.

## Capabilities

### New Capabilities
- `teacher-names`: Canonical teacher names, migration, administration, and identity preservation.

### Modified Capabilities

## Impact

Teacher identity resolution, timetable and staffing UI, administration authorization, Inbox matching, import and backup compatibility, APIs, and existing name-override tests and documentation are affected. The completed `add-teacher-name-overrides` change describes behavior superseded by this change.
