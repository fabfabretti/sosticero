# Design

## Context

See proposal.md. `timetables.dates` unions state keys as dates with a small exclusion list. The manual recovery ledger is keyed by permit ID, so a valid record reaches `date.fromisoformat` in override impact calculation. The helper is shared by timetable import, staffing, articulation, student-group and reception workflows. Orari places its general error above the timetable cards.

## Goals / Non-Goals

**Goals:** Make date selection reflect the shape of stored state and preserve all applicable impact calculations; associate override errors with the active editor without losing drafts.

**Non-Goals:** Changing permit recovery semantics, editing or migrating operational records, or modifying articulation policies.

## Decisions

- Use an explicit inventory of date-keyed state fields plus statistical day keys, checked against the state schema and all helper callers. This makes the date contract visible and avoids silently accepting arbitrary identifiers; simply ignoring malformed dates could conceal missing impact days. Check date-keyed permit and assignment records remain included.
- Place override preview/save errors next to the active card's controls, retaining general page feedback for unrelated actions. Preserve draft and stale-result protection on errors, and avoid duplicate announcements. Keep successful-save refresh failure distinct from a failed save.
- Reproduce with representative manual recovery state in an isolated database and exercise the shared helper's callers and an end-to-end override preview/save, including existing assignment review and articulation data. Actual production drafts are unavailable, so use representative cells rather than claiming exact reproduction.

## Risks / Trade-offs

- [An omitted date-keyed field misses impacts] → Audit every current state field and caller; test date sources that have no corresponding statistics record.
- [A new state field is added later] → Make the date-keyed contract explicit and cover it in focused tests.
- [Concurrent or stale preview] → Retain existing basis, token and transaction checks; keep failed drafts intact.

## Migration Plan

No schema or data migration. Verify on a temporary isolated testing database and deploy through the established script; use read-only production checks. If rollback is needed, use a compatible code release and preserve all production data rather than restoring an old database snapshot.
