# Proposal

## Why

Operators cannot correct an erroneous “Ha già rifiutato” entry from the interface. A targeted removal makes that history maintainable without affecting assignments.

## What Changes

- Make each displayed refusal name selectable, with a strikethrough on hover and keyboard focus and a confirmation before removal.
- Remove only the selected teacher's refusal for the selected date and row, with campus authorization and concurrent-edit protection.
- Preserve other refusals and all assignments, including when a grouped refusal originally populated several rows.

## Capabilities

### New Capabilities

- `substitution-refusals`: Removal of individual entries from persistent row-level refusal history. This capability was introduced by the existing unarchived `track-substitution-refusals` change and has no main spec yet.

### Modified Capabilities

None.

## Impact

The substitution table, assignment-related backend mutation and concurrency handling, and focused UI/API tests are affected. No new dependency or archive format is anticipated.
