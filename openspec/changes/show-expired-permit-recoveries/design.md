# Design

## Context

Recovery eligibility currently excludes expired permits, while validation rejects any assignment after the permit deadline. The candidate drawer groups RP candidates by convenience, and normal availability takes precedence. Recovery links are persisted and validated during ordinary saves and archive operations.

## Goals / Non-Goals

**Goals:** Make the new choice persistent and administrator-controlled, label the permit actually consumed, and preserve recorded recoveries across policy changes.

**Non-Goals:** Changing deadlines, bulk editing permits, overriding scheduling constraints, or modifying production records during verification.

## Decisions

- Store a default-off shared setting using existing administrative authorization and backup conventions. A frontend-only toggle would not secure direct assignment requests or survive reloads.
- Select unexpired outstanding permits first, then expired permits in deterministic deadline order. Return the selected permit's expiry state in the candidate response, rather than warning based on a mixed aggregate balance.
- Enforce the setting when creating a new recovery assignment, but record enough explicit evidence to validate a previously authorized expired assignment independently of the current setting. Preserve that evidence in portable exports and imports; legacy invalid assignments must not silently become valid. Keep balance, identity and concurrent assignment checks unchanged.
- Reuse the existing warning tag style in the candidate drawer. Preserve the existing convenience and other category rules.

## Risks / Trade-offs

- A setting change or simultaneous assignment can race with saving → recheck the policy and available capacity in the same transaction.
- Old versions cannot necessarily interpret an assignment made after expiry → document rollback limitations and use the coordinated recovery procedure rather than silently discarding assignments.
- Availability statistics currently count only date-eligible recoveries → explicitly check and document consistency with the chosen setting during implementation.

## Migration Plan

Existing installations default to disabled and retain existing records. Deploy using the project's normal snapshot procedure; do not write production test data. Rolling back after expired assignments exist requires a coordinated compatible recovery plan.
