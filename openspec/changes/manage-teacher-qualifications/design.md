# Design

## Context

Paid finance stores overrides by stable teacher ID in its configuration and otherwise prices ITP as diplomato and all other roles as laureato. The rule uses role, not CdC directly. Staffing combines imported timetable identities and separately managed people; managed-person validation currently enforces an exact set of fields. Pricing can use historical timetable datasets and is recalculated on financial configuration changes.

## Goals / Non-Goals

**Goals:** Preserve each person's classification across timetable versions, imports, staffing changes, and supported restore paths; use one authoritative choice for pricing.

**Non-Goals:** Infer actual qualifications from CdC, change timetable roles or scheduling, or introduce historical qualification periods.

## Decisions

- Store explicit qualifications keyed by stable person ID in a portable operational document, independently of timetable versions and managed-person records. This covers imported and managed teachers consistently and avoids changing an imported dataset each time a qualification is edited. Reuse existing storage only if it provides the same persistent semantics and atomic updates; do not leave two independently editable sources of truth.
- Initialize each existing identity once from its financial override, otherwise its current role (ITP → diplomato; others → laureato). Preserve existing overrides as input, not a competing pricing source. Choose a deterministic current catalog value for identities in multiple timetable versions; do not rederive saved values. On later timetable imports initialize newly seen identities while retaining previously recorded values.
- For new people, derive the displayed initial value from their own selected role using the current rule. CdC is not itself currently used for pricing. Update the suggested value as inputs change only until the administrator explicitly selects a value; save the final selection with creation, including the long-term substitute path.
- Expose a single qualification editor in Gestione docenti. Remove the old classification editor in economic settings after migration, while preserving budget and rate controls. Guard writes with the existing authorization, generation and concurrency patterns and make qualification changes and repricing atomic.
- Recalculate paid assignments using the stable identity's saved qualification, independent of assignment date; keep current unpriced behavior if the relevant site rate is absent. The existing system already reprices historical assignments, so historical qualification periods are not introduced.
- Include the document in portable archives and backup validation. Normalize legacy documents on initialization and restore using their own teachers and finance configuration, not unrelated live data. Handle identities only present in historical versions and safely preserve unresolved assignments.

## Risks / Trade-offs

- [Initialization may accidentally overwrite an exception or rederive after import] → Make migration idempotent and test override precedence, repeat initialization, and later imports.
- [Restore or older clients can reintroduce conflicting financial overrides] → Define one authoritative source and normalize supported legacy payloads; reject stale writes through existing concurrency checks.
- [Pricing changes can affect existing totals] → Reprice atomically and show the resulting financial values; test unconfigured and zero rates.

## Migration Plan

Normalize existing records without deleting financial configuration or assignments; initialize from existing overrides or the current role, and reprice all saved paid assignments on first upgrade. Historical roles do not determine the migrated qualification. Deploy using the standard server snapshot and release verification. A rollback restores the pre-deployment snapshot if the old release cannot interpret the new data; do not silently discard subsequent operational changes.
