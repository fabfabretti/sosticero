# Design

## Context

Refusals are stored per date and row as teacher IDs and name snapshots, independently of assignments. The assignment concurrency token already covers the row, assignment and refusal history. Existing assignment mutations check campus authority and preconditions inside a write transaction. Simple destructive actions elsewhere use `window.confirm`.

## Goals / Non-Goals

**Goals:** Correct one visible history entry without changing assignment state or losing concurrent edits.

**Non-Goals:** Bulk history editing, grouped deletion, deleting teacher accounts, or changing the archive format.

## Decisions

- Render each name as a text-styled button with accessible removal labeling, hover/focus strikethrough and the existing native confirmation pattern. This supports touch and keyboard without introducing a dialog framework.
- Add a targeted, mutually exclusive server mutation using date, row and teacher ID, and the existing assignment-row precondition. Resolve row/campus authority server-side and remove only that entry in the transaction; reject absent or stale entries. Do not send a replacement history array, which could overwrite concurrent edits.
- Refresh authoritative state and use existing busy/error/conflict feedback. Name display continues to prefer the current name and fall back to the snapshot.
- Retain per-row scope for grouped refusals: original group membership is not retained as a deletion unit, so inferred bulk removal would risk unrelated history.

## Risks / Trade-offs

- A stale view could target an entry that changed → check the existing row token inside the transaction and reject stale edits.
- A name alone may not suggest an action on touch screens → expose an accessible label and descriptive title while preserving the requested compact display.
- The original refusal capability currently exists only in an unarchived change → preserve its capability path and coordinate archive order so both sets of requirements are retained.

## Migration Plan

No data migration or schema change is expected. Verify on an isolated testing database, then deploy using the existing release script and read-only production checks. Recovery follows the existing deployment snapshot procedure; do not restore operational data automatically.
