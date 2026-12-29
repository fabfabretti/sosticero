# Design

## Context

The recovery ledger derives capacity from stable permit IDs, RP assignments and manual recovery notes. Assignments are keyed by date and row; manual paid assignments use a marker on the saved assignment. Permit edits and imports validate the ledger, and concurrency baselines include manual recovery state. The existing RP eligibility implementation permits recovery before a recorded permit's date; an older candidate-selection scenario and deadline spec conflict with current behavior (the code uses two calendar months). Preserve actual RP behavior and do not silently change deadline rules.

## Goals / Non-Goals

**Goals:** Integrate explicit advances into existing accounting and safeguards while retaining assignment provenance and allowing intentional reconciliation reversal.

**Non-Goals:** Inferring advances from RP dates, changing RP attribution or deadlines, or supporting undated manual balances as recipients.

## Decisions

- Store an explicit advance designation with the manual assignment and persist its reconciliation to a stable dated permit identity. Refer to the assignment by date and row key; account for row moves and every mutation path, including indirect removal. Reject changes that would invalidate a used link. This retains provenance rather than manufacturing a recovery or an independent balance.
- Extend the shared ledger to count advances alongside RP and manual recoveries, deriving available advances from unlinked designated assignments. Validate teacher identity, date ordering, uniqueness and combined capacity on every relevant transaction and import. Retain the current RP eligibility and attribution logic.
- In permit create/edit, offer a count and preview deterministic oldest eligible hours. Preserve existing links by default; explicitly removing links releases them. Save selected identities and the permit atomically, rechecking availability and capacity against current state. Include relevant links and advance availability in conflict protection; reject stale selections while retaining the form draft. Never silently choose different hours from the preview.
- Display available hours by teacher across campuses, with original dates and periods; identify future scheduled hours. Show consumed hours in permit details and reports. Reuse shared controls and the design system.
- Treat missing advance metadata as empty; do not infer historical advances. Preserve metadata through existing archive and backup flows, reject invalid imports, and ensure old clients omitting new fields cannot silently erase links.

## Risks / Trade-offs

- [Indirect assignment removal or movement leaves dangling references] → Identify and guard all mutation and bulk reconciliation paths, not only the manual dialog.
- [Concurrent operations allocate the same hour or exceed capacity] → Transactional revalidation and conflict feedback against the previewed identities.
- [Later rollback cannot understand new metadata] → Keep the deployment snapshot and use a compatible release or an explicitly approved coordinated restore; never overwrite newer production data automatically.
- [Live specification differs from implementation] → Cover pre-permit RP and the actual deadline with regression tests; record the mismatch rather than changing behavior as part of this feature.

## Migration Plan

Initialize missing metadata without rewriting existing records; validate legacy and new archive round trips on isolated data. Deploy using the existing script after tests, then verify the release read-only. Retain the server's pre-deployment recovery snapshot.
