# Design

## Context

The drawer receives backend candidates with overlapping `tag`, `typeLabel`, `why` and `exceptional` fields. Broad disabled CSS strikes all bold descendants. Paid candidate generation repeatedly computes totals from the already loaded state; the same totals helper also serves the paid report. Consultation uses the same drawer and candidate ordering.

## Goals / Non-Goals

**Goals:** Present independent facts consistently and reuse existing state without extra requests; preserve assignment validation and consultation semantics.

**Non-Goals:** Configurable sorting, palette changes, schema migration, changes to paid reports, or changes to eligibility.

## Decisions

1. Provide structured warning facts where current labels conflate type and issue, rather than parsing translated display strings. Preserve existing API fields where other callers depend on them. Render one kind plus separate warning chips; allow multiple warnings and preserve useful RP and unknown-campus details.
2. Derive the cross-campus warning independently of type, using known candidate and selected campus; unknown is not a mismatch. Apply muted styling without obscuring text. Scope strikethrough to the blocked teacher name only, not transient loading or permission state. Retain confirmation and server validation for exceptional actions.
3. Calculate accepted paid counts once from the already loaded assignments per candidate-list request, including future dates and treating missing/false acceptance as unaccepted. Feed that count to paid candidates for sorting and display; retain the paid report's existing totals semantics. Reuse it for consultation and selected-candidate paths without extra I/O. If this cannot be achieved without additional requests, stop and revisit the user's selected-date fallback rather than silently adding requests.
4. Compute the star from selectable paid options in the displayed context, including selectable exceptional options and all ties; blocked options do not set the minimum. Paid candidates are sorted by the same count with existing name/ID tie breakers. Keep other tier ordering unchanged.
5. Scope layout changes to the drawer, retaining role, weekly classes, both affinity badges, recovery details and special options. Use existing neutral chip styling; no palette redesign. For matching CDC use the theme's high-contrast foreground rather than hard-coding white in light mode. Maintain keyboard, focus, read-only and mobile behavior.

## Risks / Trade-offs

- [Overlapping warning sources] → Test mixed activities, reception, disabled hours and cross-campus compresenza together so no issue is lost or duplicated.
- [Shared totals semantic drift] → Keep report totals separate and cover accepted, rejected and missing statuses, future dates and tied candidates.
- [Different consultation context] → Test both assignment and consultation, including missing target campus and class.
- [Existing specs describe an explicit action label] → Update the exceptional-assignment requirement while preserving confirmation and hard restrictions.

## Migration Plan

No database migration. Verify focused backend/frontend behavior and an isolated testing container, then deploy using the project deployment script and read-only release checks. Roll back application code through the normal coordinated release procedure if needed; do not restore data automatically.
