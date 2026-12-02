# Proposal

## Why

The office cannot mark permit hours recovered outside a substitution, so the register can show debt that has already been settled. Manual recovery with an explanation will let users correct that balance without altering previous assignments.

## What Changes

- In an existing permit's edit form, let users mark remaining recovery slots as manually recovered and enter a note for each; allow correction or removal of manual entries.
- Show manual recoveries and notes in the permit register alongside existing substitution recovery details, and include them in balances and eligibility.
- Preserve existing records and links, protect against over-recovery and conflicting edits, and support backup and archive round trips including legacy data.
- Allow manual recovery of expired permits without requiring a recovery date.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `permessi`: Record, display and account for manual recoveries of dated permits alongside linked substitutions.

## Impact

Permit editing and register UI, recovery ledger and permit API, concurrency protection, archive validation and relevant backend and frontend tests. No new dependencies are anticipated.
