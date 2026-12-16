# Design

## Context

Dated permits already retain creator identities and resolve current account names with stored fallbacks. Manual balances currently store hours and identity without creator metadata. The dated table filters locally and paginates at 25; the report currently uses all rows.

## Goals / Non-Goals

**Goals:** Reuse attribution and UI patterns, preserve existing data and make report scope match visible filter selections.

**Non-Goals:** Changing recovery accounting, inventing authors for arbitrary imported historical balances, or introducing a general filtering framework.

## Decisions

- Store manual creator metadata using the same identity and fallback conventions as dated permits; populate it on creation and preserve it on edits. Extend validation, deletion, backup and portable archive handling consistently. Reuse existing account resolution rather than matching display names at render time.
- Perform a targeted, idempotent attribution of existing installation balances to the verified Fabiola Fabretti account ID. Verify the account through a read-only check before applying, never overwrite existing attribution, and fail safely if the identity is missing or ambiguous. Do not silently attribute balances subsequently imported from legacy archives. A blanket name-based migration would risk attributing unrelated records.
- Maintain separate filter state per section while sharing the smallest useful controls and predicates; derive teacher and creator options from that section's full records, including historical or unknown identities. Preserve existing sorting and filter before pagination. Use the existing completed-row class for manual balances.
- Feed the report the filtered, unpaginated records, independently for each section, and include filter labels and explicit empty sections in preview and PDF. This avoids differing printed and displayed scopes while retaining all matching pages.
- Combine permit date and periods in the register cell and keep request date separate. Show days remaining with hours to recover and retain accessible deadline sorting. Keep recovery details together and report columns unchanged.

## Risks / Trade-offs

- [Incorrect historical attribution] → Resolve and verify the actual account ID; never infer from a name alone or overwrite an author.
- [Portable data references unavailable accounts] → Follow the existing dated permit fallback and validation behavior; preserve historical attribution across backup/import.
- [Filtered reporting hides excluded records] → Show active filters and section-specific empty states in both preview and PDF.

## Migration Plan

Implement and test the attribution change and installation-specific backfill against isolated data first. Deployment must preserve the installation snapshot and verify the target account and backfill without changing other operational records. If the account cannot be verified, stop the attribution step and report it. Follow the established coordinated recovery procedure rather than restoring an old database over new writes.
