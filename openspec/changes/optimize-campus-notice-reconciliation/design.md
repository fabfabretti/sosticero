# Design

## Context

See proposal.md. `save_state` currently reconciles all assignment dates before writing statistics and state. Its `days` parameter is for statistics, not notice impact: notably `dis` edits pass an empty list. Other paths independently reconcile timetable, staffing, articulation and student-group changes. Notice reconciliation mutates stored acknowledgement metadata, so narrowing its scope must preserve all affected dates.

## Goals / Non-Goals

**Goals:** Reduce unnecessary historical timetable resolution while preserving notice state, atomic writes and concurrency behavior.

**Non-Goals:** Change notice semantics, database schema, storage, backup format, or optimize every endpoint. Do not rely on production behavioral writes.

## Decisions

1. Give notice reconciliation its own explicit affected-date scope, separate from statistics dates. Absence and class-absence entries use all dates actually edited, including range and future modes; availability (`dis`) uses its edited dates even when statistics dates are empty; Inbox uses changed dates; permit moves include source and destination; assignment operations use their day. Audit each caller and its dependencies before deciding its scope. Recurring paid availability and finance/qualification updates retain the current conservative sweep unless narrower scope is proven equivalent. Unknown scope defaults to a full sweep, never silently to none.
2. Leave independent timetable, staffing, restore, overrides, articulation and student-group reconciliation paths intact unless separately proven safe. Before resolving a timetable, skip a day only when it has no stored campus notice metadata: `reconcile` already returns immediately in that case. Preserve checks across all affected dates, including old and future dates.
3. Keep reconciliation, statistics, state writes, attachment cleanup and conflict checks in the existing transaction. Do not change validation, lock acquisition, database settings, backup behavior or recovery. A failure must still roll back the entire operation.
4. Compare the optimized and baseline paths on isolated equivalent snapshots and representative sequences, checking complete resulting state and statistics, notice status, attachment references and conflicts. Include pre-existing stale notices: narrowing a routine can stop the incidental cleanup of unrelated stale metadata; explicitly evaluate this compatibility risk and retain a full sweep or another safe handling if equivalence is not demonstrated.
5. Benchmark a single-day and multi-day save plus the subsequent day refresh using the same representative isolated fixture before and after. Report timings and fixture sizes, without a brittle wall-clock threshold in automated tests. Also verify unrelated dates do not trigger timetable resolution in a scoped save.

## Risks / Trade-offs

- [Missed cross-day dependency or stale notice] → Audit every caller and date dependency, test old and new states, retain conservative scope where uncertain.
- [Statistics dates mistaken for notice dates] → Separate parameters and explicitly cover `dis` and moved permits.
- [Failure leaves partial data] → Preserve transaction boundaries and test injected failure and stale concurrent edits on isolated data.
- [Benchmark does not represent live use] → Include realistic history and sizes; report measured scope and variation, and perform only read-only production checks after deployment.

## Migration Plan

No database migration. Run focused regression and isolated container verification; deploy with the normal snapshotting script and verify the release read-only. If deployment fails, follow its reported recovery procedure; do not restore or overwrite operational data without explicit authorization.
