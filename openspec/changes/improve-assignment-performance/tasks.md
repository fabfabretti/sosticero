# Tasks

## 1. Baseline

- [x] 1.1 Prepare a private isolated representative database and exercise add and remove; verify testing mode and report fixture size without personal data.
- [ ] 1.2 Measure repeated save, refresh, response transfer and browser rendering separately; record typical and slow timings and the measurement environment.

## 2. Reuse request-local data

- [x] 2.1 Present a concrete patch for duplicate assignment history/dataset work and focused tests for manual review; wait for the user's direction before applying it.
- [x] 2.2 Apply the reviewed scope and verify assignment behavior, concurrency, transaction rollback and equivalent resulting state with focused tests.
- [x] 2.3 Repeat baseline measurements on equivalent data, run isolated container checks, deploy the approved stage and verify the release read-only.

## 3. Limit notice reconciliation

- [ ] 3.1 Audit callers and affected dates using the existing `optimize-campus-notice-reconciliation` design, including stale notices and multi-day operations; present a concrete patch and tests for manual review, then wait for the user's direction.
- [ ] 3.2 Apply the reviewed scope and verify grouped notices, affected and unrelated dates, future/range operations, conflicts and rollback using focused tests.
- [ ] 3.3 Repeat baseline measurements, verify the isolated container and deploy the approved stage with read-only release checks; reconcile the earlier OpenSpec change's tracking.

## 4. Address remaining measured delays

- [ ] 4.1 Profile refresh, response transfer and browser rendering after earlier stages and record the remaining bottleneck; if no material issue remains, document that later changes are unnecessary.
- [ ] 4.2 If justified, present a small patch and focused tests for the highest remaining bottleneck for manual review, then wait for the user's direction; otherwise record the evidence for skipping it.
- [ ] 4.3 If approved, apply the reviewed patch, run relevant regression and isolated container checks, compare timings and deploy with read-only release checks; otherwise record the decision.
- [ ] 4.4 Assess whether storage restructuring is supported by measurements; if so, document a separate migration proposal for review rather than changing the schema here.
