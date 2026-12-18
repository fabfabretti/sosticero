# Design

## Context

See proposal.md. `hourTypes` currently has independent policies with exact-field validation; membership is scattered across hard-coded activity lists. Assignment `t` mixes hour codes with derived CP/CA categories. Statistics preserve dated context and a copy of assignments. Appointments resolve inherited timetables dynamically, with a special legacy POT exclusion.

## Goals / Non-Goals

**Goals:** One administrator-defined family; preserve subtype identity and saved substitutions; support old databases and restore paths; consistent labels and reports.

**Non-Goals:** A generic hierarchy for all activities, rewriting unrelated substitution types, redesigning statistics storage or performance, or publishing teacher data.

## Decisions

1. Extend the existing global hour-type policy with an explicit family flag for imported codes; POT is intrinsically the base. Missing fields on old data default to nonmember for all other codes. Preserve existing availability, visibility, school, colors and optimistic concurrency. Validate and round-trip both legacy and new formats; no implicit enrollment of ALF, PE, RIT or CPO. A separate hard-coded subtype list would defeat the feature.
2. Provide central family predicates and formatting, and pass policy to operations that currently depend on hard-coded POT-related lists, including class commitment, absence rows, RP context, timetable overrides, appointments and availability. Distinguish genuinely independent rules such as UTC/UTS office duties. Retain all original activities and labels; define deterministic mixed-code rendering and expose non-family activity warnings following existing paid-availability behavior. Never silently relax safety constraints or double count a slot.
3. Use the underlying hour code as the coverage type for family hours, including same-class coverage; expose compresenza context independently in candidate presentation. Namespace newly saved activity identities internally so an imported code such as PAID or C cannot collide with a built-in substitution category. Aggregate existing unambiguous raw codes with their namespaced equivalents, and keep built-in categories distinct. Chart, daily table, CSV, print and assignment views use shared category presentation based on current settings. Ensure ordinary co-teaching and unrelated types remain unchanged. Preserve current codes in historical records, and avoid treating a changed display classification as a change to an assignment.
4. Change assignment validation so policy-family changes alone do not mark saved assignments invalid, while actual independent conflicts and explicit edits still work. Audit all callers of revalidation and timetable reconciliation rather than exempting specific codes. Test add and removal of membership both before and after unrelated edits.
5. Apply family membership to the legacy default exclusion in long-term replacement resolution, including prior appointments without explicit `activityHours`; preserve existing explicit choices. Current read-only inspection found four appointments, three without explicit choices and no matching imported activity codes, but overrides and future data must be handled generally.
6. This experimental installation will be converted once: backfill historical CP to POT and CA to ALF in the operational database, statistics and retained assignment evidence, and in its managed backups. Before conversion retain untouched, verified private copies of each backup; never modify complete installation recovery snapshots. Verify converted copies, then coordinate the production conversion with deployment under the existing lock and stopped-data snapshot. Keep the one-time converter outside normal application and restore behavior; no CP/CA compatibility logic remains in the application. Inventory and explicitly report copies outside server control, including downloaded archives, and do not claim these have been converted. Do not infer missing subtypes of other historical categories.
7. Preserve campus filtering and unknown-campus accounting. Weekly family totals include disabled and class-associated hours; enabled hours satisfy the existing per-hour and all-code availability checks. Original imported timetable data and source identities remain unchanged.

## Risks / Trade-offs

- [Changed interpretation of historic activity codes] → Current settings deliberately control labels and grouping; no historical family snapshots and no changed assignment identity.
- [Compresenza detail lost for converted CP/CA] → The chosen historical category is the hour type; those legacy codes no longer independently record same-class context.
- [Legacy restore or correction evidence missed] → Inventory all stored representations and managed backups; test converted backups on disposable databases. Unconverted external backups require separate conversion before use.
- [Mixed duty unexpectedly released] → Retain each code and existing availability restrictions; warn visibly, test UTC and other combinations with paid-availability interaction.
- [Configuration changes impact existing derived appointment timetables] → This is intended for legacy default exclusions; preserve explicit per-hour choices and test both.

## Migration Plan

Implement and verify on disposable databases, preserve verified untouched copies of managed backups, then coordinate the one-time conversion with deployment and its protected recovery snapshot. No automatic restore or production test writes. The backfill must preserve operational records except the agreed CP/CA category conversion; rollback requires the existing coordinated image-and-snapshot recovery procedure and explicit approval because later writes may exist.
