# Design

## Context

See proposal.md and the candidate-selection delta. Paid slot evaluation currently combines lessons, student groups and receptions into one occupied flag. That flag drives exceptional ordering, confirmation and saved-assignment validation, and causes consultation to filter the candidate out.

## Goals / Non-Goals

**Goals:** Keep the normal candidate and validation paths aligned while identifying reception overlap separately from other occupied activities.

**Non-Goals:** Change RP eligibility, reception imports, paid declarations, campus transfer rules or the treatment of other commitments.

## Decisions

- Evaluate reception overlap separately from lesson and student-group occupancy. Only the latter retains the existing exceptional behavior for paid candidates. This avoids introducing a separate ranking exception and lets the existing normal paid ordering and consultation filter work naturally.
- Carry an explicit reception indication to the candidate presentation and reuse existing label styling. Keep it visible even when another simultaneous activity makes the candidate exceptional.
- Use the same slot semantics for new assignments and revalidation of saved paid assignments. Preserve historical exceptional flags and other hard restrictions. An alternative that only changes rendering or ranking would leave the server and consultation inconsistent.

## Risks / Trade-offs

- [Overlapping commitments are accidentally downgraded] → Verify combinations of reception and other commitments, as well as absence, double booking and campus constraints.
- [Saved assignments fail revalidation] → Cover both newly saved non-exceptional reception overlaps and existing exceptional paid records.

## Migration Plan

No data migration is expected. Deploy through the existing release process after isolated verification; a rollback uses the existing coordinated recovery procedure if required.
