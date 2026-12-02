# Design

## Context

See proposal.md. `backend/recovery.py` builds a ledger keyed by stable permit IDs from dated permits, manual balances and RP assignments. RP assignments consume capacity but do not identify an original permit period. Permit edits and archive imports validate the ledger; shared editing uses record preconditions. The register renders recovery summaries in `frontend/src/main.tsx`.

## Goals / Non-Goals

**Goals:** Integrate undated manual recoveries into the same capacity accounting while preserving existing assignments, permit identity and portable history.

**Non-Goals:** Associating recoveries with original timetable periods, changing RP attribution or deadlines, or adding manual recovery to the separate undated manual-balance feature.

## Decisions

- Store manual recovery notes as a separate collection keyed by stable dated permit ID. Each entry consumes one hour; treat a missing collection as empty. This avoids fabricating assignments, preserves existing records and keeps entries attached through valid permit moves. Validate note types and bounds using existing note conventions, references, and combined capacity on every relevant write and archive import. Removing a permit must not leave dangling entries.
- Include both recovery kinds in ledger counts, summaries, eligibility and edit protection. Keep RP details and dates intact and expose manual entries with an explicit kind and note. Manual entries have no date and do not pass through RP deadline validation, including for expired permits. A permit with recoveries cannot be deleted or reduced below the combined count; users can remove manual entries and save before deleting or reducing it, while linked assignments retain existing protections.
- Present existing manual entries as checked slots and available capacity as unchecked slots, with a note field for each selected slot. Slots are counts, not original period identifiers. Existing linked RP recoveries remain visible and cannot be changed here. Save the permit and its manual entries atomically. Preserve manual entries if older API clients omit the new field; explicit empty input clears them.
- Include manual entries and linked recovery capacity in the displayed editing baseline or otherwise recheck transactionally. A concurrent assignment or edit must not be overwritten or produce over-recovery; retain the draft on rejection. Reuse existing shared-edit conflict behavior.
- Extend export/import validation and normal state initialization without rewriting legacy records or inferring recovery history. Backups preserve the collection as part of the database. Existing archives remain valid.

## Risks / Trade-offs

- [An undated entry cannot demonstrate when recovery occurred] → Display its manual status and note, without implying a date or period.
- [A concurrent RP assignment consumes the last slot] → Recheck within the save transaction and reject stale/over-capacity saves without losing the draft.
- [An older release may not understand new metadata] → Deploy backend and frontend together; before rollback, retain the deployment snapshot and use a release that understands the new field, or restore a suitable backup after assessing subsequent changes.

## Migration Plan

Default missing metadata to empty; do not modify existing permit or assignment records. Verify with isolated test data and archive round trips, deploy with the existing server deployment script, and verify the release read-only. Retain the deployment snapshot for recovery.
