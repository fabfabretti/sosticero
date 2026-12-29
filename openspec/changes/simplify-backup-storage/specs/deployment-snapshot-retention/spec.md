# Spec Delta

## Purpose

Preserve useful deployment recovery points while making storage cleanup predictable, inspectable and safe.

## ADDED Requirements

### Requirement: Age-based deployment retention
The system SHALL retain all deployment snapshots younger than seven days, the newest per UTC day from seven to under 30 days, the newest per UTC ISO week from 30 to under 90 days, and the newest per UTC calendar month thereafter. At least the two newest eligible snapshots SHALL be retained.

#### Scenario: Several releases in a day
- **WHEN** multiple eligible snapshots are between seven and 30 days old on the same UTC day
- **THEN** the newest of that day's snapshots is retained

#### Scenario: Few available snapshots
- **WHEN** fewer than two eligible snapshots exist
- **THEN** all eligible snapshots are retained

### Requirement: Reviewable safe cleanup
Cleanup SHALL generate a read-only inventory of retained and proposed deleted snapshots, ages, allocated sizes and total estimated savings. It SHALL preserve unrecognized, special, incomplete, invalid or future-dated entries. Initial cleanup SHALL require explicit approval of the concrete list, and SHALL revalidate it before deletion.

#### Scenario: Inventory differs before deletion
- **WHEN** the inventory or eligibility of a listed snapshot changes after review
- **THEN** cleanup stops without deleting the changed candidate and requires a fresh review

#### Scenario: Unknown recovery point
- **WHEN** an entry is not a recognized complete deployment snapshot
- **THEN** it is listed separately and is never automatically deleted

### Requirement: Ongoing retention follows successful verification
Automatic retention SHALL run only after a new recovery snapshot and deployment have both been verified. A failure SHALL preserve existing recovery points and report the failure.

#### Scenario: Deployment fails
- **WHEN** the new deployment or its recovery snapshot fails verification
- **THEN** no existing snapshot is removed by retention
