# Design

## Context

See proposal.md. A local profile of a production database copy measured removal at 0.49 s and day generation at 0.20 s with profiling; this excludes HTTP transfer, browser rendering and server differences. The assignment path reads history three times, rebuilds effective datasets and runs notice reconciliation over stored historical notices. The UI awaits save and refresh sequentially.

## Goals / Non-Goals

**Goals:** Improve measured assignment latency incrementally; preserve grouped communication, authorization, concurrency, atomic writes and historical records; make each change inspectable before implementation.

**Non-Goals:** A wholesale rewrite, changing notice UI or semantics, introducing a database migration, or promising a fixed speedup before end-to-end measurements.

## Decisions

1. Measure representative add and remove operations on isolated data, with separate save, refresh, response size, transfer and browser-render durations. Report sample size and typical and slow results. Establish the baseline before changes and repeat the same workload after each stage. Never write production data.
2. Before each implementation stage, identify exact files and present a concrete proposed diff or patch for the user's manual review; wait for explicit direction before applying that stage. Keep stages small enough to understand independently. Explain tests and deployment before the review. The existing notice plan is the starting point for the notice stage, not a second implementation.
3. First remove duplicate history and dataset work within a request where the profile supports it. Request-local reuse avoids invalidation concerns of a global cache. Preserve transaction boundaries, mutable-state isolation and stale-edit checks. Measure before expanding scope.
4. Scope notice reconciliation separately from statistics dates. One-day assignment changes should affect that day; range, future, timetable, staffing and restore operations can affect more. Audit callers, including availability and permit moves. Retain conservative handling for unproven dependencies, and explicitly assess pre-existing stale notices instead of assuming equivalence. Preserve grouped notices and their invalidation semantics.
5. If refresh remains material, reuse already computed rows and notices within the request and investigate auto-availability and response serialization. If browser or network time dominates, address only the measured source. Explore JSON storage restructuring only if evidence shows material remaining cost and a separate migration design is warranted.
6. Preserve existing behavior with focused regression tests, conflict and rollback checks, and representative add/remove, notice, multi-day and refresh checks. Compare complete affected state where relevant. Report timings rather than enforcing fragile absolute wall-clock tests.

## Risks / Trade-offs

- [Incorrect notice scope] → Audit all callers and date dependencies, cover multi-day changes and stale metadata, and keep conservative scope where unproven.
- [Shared mutable data or stale concurrency values] → Restrict reuse to a request and retain transactional and conflict tests.
- [Misleading benchmarks] → Compare equivalent workloads and distinguish profiled backend time from user-visible end-to-end time.
- [Repeated plans drift] → Treat the existing notice change as the authoritative detailed starting point for that stage and reconcile its tracking when applied.

## Migration Plan

No migration is planned. For each completed approved stage, run focused checks and isolated container verification, deploy with the project deployment script, and verify read-only. Follow its recovery procedure on failure; never restore production data automatically.
