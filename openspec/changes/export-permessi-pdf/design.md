# Design

## Context

Permessi receives dated permits, date-effective teaching sites, author identities, recovery details and manual balances in its existing response. It constructs `allRecords` before filtering and pagination. Existing browser-side exports use jsPDF. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** Produce a complete, legible report from a consistent saved snapshot, using the existing recovery accounting.

**Non-Goals:** Changing accounting, adding server-side generation, exporting attachments or general record notes, or changing register filters. Manual recovery notes are included because they are recovery details.

## Decisions

- Project a report from the unfiltered data, including all manual balances, rather than scraping the displayed table. Use deterministic descending permit date and teacher order and alphabetical manual balances; the UI's filter, page and sort do not determine report scope. Derive displayed names, author labels, sites, deadline and status consistently with the register. A snapshot avoids mixing data from a refresh during generation.
- Use jsPDF already bundled with the frontend, with a fixed paper palette, school heading, generation date, page numbers and separate sections. Wrap text and split long rows across pages with repeated section/column headings. This follows existing exports without introducing a server dependency. Fail visibly if content cannot be represented without loss.
- Enable download only after initial data is ready and no save is in progress; explain empty data and report errors. Unsaved form drafts are excluded because the report represents saved records. Quiet refreshes must not mix snapshots.

- Reuse shared Permessi controls, styling and feedback patterns, including keyboard accessibility, supported themes and responsive layouts, so the new action fits the existing application.

## Risks / Trade-offs

- [Long manual recovery notes or many recoveries] → Measure wrapped text and continue across pages; test extreme content and inspect rendered pages.
- [Register filter silently hides data] → Clearly label the action as the complete register and source it before filtering.
- [Sensitive details in a downloaded file] → Include only register fields and recovery details, not attachments or general notes.

## Migration Plan

No migration is expected. Deploy the frontend with the normal release process; rollback to the previous release removes the action without changing records.
