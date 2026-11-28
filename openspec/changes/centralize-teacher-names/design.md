# Design

## Context

Timetable versions contain imported teacher records; `appointments` adds managed people and maps timetable sources to people. `teacherNameOverrides` currently overlays `name (originalName)` at read time, includes independent matching aliases, and is included in exports and restores. Orari writes it through a dedicated endpoint. Administration's staffing area already manages teacher identities but does not offer a general rename.

## Goals / Non-Goals

**Goals:** Keep one authoritative name per stable person, preserve existing labels and identity links, and make migration and supported restores safe.

**Non-Goals:** Change staffing relationships, transfer records, or infer a new identity from name similarity. Retaining old source labels as independent search or Inbox aliases is not required.

## Decisions

- Introduce a canonical person-name registry keyed by stable teacher ID, seeded from the existing catalog and managed people, with override labels taking precedence. Route all presentation and matching through it. This avoids rewriting historical imported datasets and losing names when a new timetable arrives; retaining a display-only override with a new editor would perpetuate the old two-name model.
- Convert overrides in one database transaction, validate references, and mark completion through the canonical schema's presence/version. Preserve names for IDs present only in historical versions; fail safely on invalid data. The resulting registry stores the full label as plain text, with no separate original-name field. Repeated initialization must not reapply legacy overrides over later edits.
- Expose an administrator-authorized name update with an expected previous value or revision and validation. Place its UI within Administration's teacher management, covering both imported and managed people. Remove the Orari endpoint, component state, styles, fields, and obsolete alias logic. Stable IDs remain the keys of all operational records.
- Define a versioned archive representation for canonical names. New exports round-trip it; supported older archives are converted during restore in the same transaction as the rest of the archive. For legacy archives lacking overrides, preserve existing canonical names only for compatible IDs, rejecting incompatible references rather than silently losing them, consistent with existing legacy restore safeguards. Validate the resulting name registry before committing. Source timetable labels are fallback names only for newly encountered IDs, never replacements for established canonical names.
- Resolve ambiguous Inbox names through manual selection and use canonical names for matching, without silently treating former override components as separate aliases. Keep stored historical evidence and accepted record IDs intact.

## Risks / Trade-offs

- [A source label may later change legitimately] → Administration can deliberately rename the existing person; imports do not overwrite names.
- [Legacy data or restore references may be inconsistent] → Validate before an atomic transaction commits and report the error without partial writes.
- [Rollback to old software may not understand new names] → Deployment snapshots the database; rollback requires a compatible release and snapshot, with operational changes since the snapshot considered before restoration.

## Migration Plan

Implement and verify on an isolated database including legacy and repeat-start fixtures. Deploy using the standard server deployment script, which snapshots production before initialization, then perform read-only release and mount checks. Do not perform behavioral tests on production. A failed migration must leave the previous data intact and produce an actionable error.
