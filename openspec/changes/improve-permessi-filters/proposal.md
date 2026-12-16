# Proposal

## Why

The permit register is difficult to narrow down, and manual balances cannot be filtered or attributed to their creator. Users need to find and print relevant records without affecting the other section.

## What Changes

- Add independent, consistent teacher, creator and recovery-status filters to dated permits and manual balances, with counts and reset controls.
- Attribute manual balances to their original creator using the existing permit author pattern; attribute existing balances to Fabiola Fabretti's account.
- Strike through fully recovered manual balances and print both sections according to their respective filters.
- Compact the dated register by combining permit date and hours, and displaying days remaining with hours to recover, while retaining date and deadline sorting.
- Reuse existing patterns and shared code where practical.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `permessi`: Independent register filters, manual balance attribution and presentation, and filtered reporting.

## Impact

Permessi frontend and PDF report, permit API and storage, identity resolution, backup/import compatibility, migration and focused tests. Existing production manual balances require an intentional attribution update.
