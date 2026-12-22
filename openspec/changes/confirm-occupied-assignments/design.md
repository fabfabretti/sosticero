# Design

## Context

The assignment record already stores `exceptional` for occupied selections. Confirmation capabilities and projection currently cover RP and PAID; the assignment API and archive validation restrict accepted communication fields. Existing UI actions already implement status toggles, copy feedback and campus authorization.

## Goals / Non-Goals

**Goals:** Extend the existing assignment lifecycle with the smallest coherent change and preserve recorded state across saves, projections and archives.

**Non-Goals:** Reclassifying historical assignments without a recorded exceptional flag, inferring acceptance, altering teacher schedules or introducing a messaging service.

## Decisions

- Use the saved exceptional flag for eligibility, with existing RP/PAID and special manual assignment paths handled by their current controls. Do not infer exceptionality from current policies: those can change after an assignment. A historical record without the flag cannot safely be classified automatically.
- Extend shared confirmation eligibility and the existing status fields, rather than inventing a second store. Check status handling, display projections, replacement, unchanged saves, concurrent updates, authorization and archive validation together. Keep campus-change notices independent and avoid duplicate controls for assignments already covered by another workflow.
- Reuse existing row action patterns for copy and feedback. The request follows the paid message: `[Richiesta supplenza] <date> · <hour>ª ora · <class>`, personalized greeting, `Richiederei la sua presenza per una supplenza il <date>, <hour>ª ora, classe <class>, aula <room>, sede <campus>, durante l’ora in cui risulta impegnato/a in <activity>. Le è possibile?`, then the existing thanks and sender. Omit the activity clause when the effective activity cannot be established reliably; do not guess from the assignment category.
- Preserve existing validation, including exceptional confirmation and hard restrictions. Unchanged saves retain flags and statuses; replacing an assignment starts fresh. Copy does not toggle statuses.

## Risks / Trade-offs

- Historical records may lack the exceptional flag → do not infer eligibility from changed timetables or policies; check the cited examples read-only if accessible and report limitations.
- Current timetable activity may differ from the original → include an activity only when reliably resolved, otherwise omit it.
- Confirmation projections can affect public display and other callers → add focused coverage for their existing behavior and the new eligibility.

## Migration Plan

No bulk data migration is needed. Deploy the application normally after isolated tests; existing flagged assignments acquire unset controls on read. Follow the established backup and recovery procedure rather than automatically restoring data on deployment failure.
