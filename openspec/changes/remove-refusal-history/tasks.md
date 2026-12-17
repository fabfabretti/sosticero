# Tasks

## 1. Targeted history removal

- [x] 1.1 Add an authorized, transactional row-specific refusal removal mutation with existing concurrency preconditions; verify focused backend tests cover persistence, other names and assignments, grouped rows, invalid requests, permission denial and stale edits.
- [x] 1.2 Update the relevant operator documentation for individual row removal and verify it describes grouped refusals accurately.

## 2. Interface

- [x] 2.1 Render each refusal name as an accessible action with hover/focus strikethrough and existing-style confirmation; verify focused frontend tests cover confirmation, cancellation, keyboard activation, current and fallback names, busy state and error feedback.

## 3. Integration and release

- [x] 3.1 Run focused backend and frontend checks and production build; verify removal, cancellation, reload and responsive interaction in a uniquely named isolated testing project after checking its mount, allocated port, testing endpoint and red ribbon; stop only that project afterward.
- [x] 3.2 Deploy with `./scripts/deploy.sh` and verify the release with read-only checks; record the outcome without creating production test data.

## Workflow follow-up

- Coordinate archiving with `track-substitution-refusals` so the existing and new capability requirements both reach the main spec.
