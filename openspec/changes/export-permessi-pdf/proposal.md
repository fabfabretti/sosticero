# Proposal

## Why

Staff need a printable record of the complete Permessi register, including recoveries and outstanding balances, without assembling it from paginated screens.

## What Changes

- Add a PDF download for the entire register, independent of the current author filter and page.
- Include dated permits and manual balances, recovery details, remaining hours and expired status in a readable multi-page report.
- Generate the report from saved data without changing operational records.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `permessi`: Add a complete printable PDF register.

## Impact

The Permessi frontend and a browser-side PDF generator using the existing jsPDF dependency; no database migration or API change is expected. Verification uses isolated data and rendered PDF inspection.
