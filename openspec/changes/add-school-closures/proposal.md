# Proposal

## Why

School closures can affect only some periods or one campus, but timetable-based absence and substitution calculations currently treat those periods as open.

## What Changes

- Let administrators manage dated closures for selected periods or a whole day, in Centrale, Succursale, or both.
- Exclude closed periods from applicable absence and substitution demand and counts; free ordinary affected substitutions when saving a closure.
- Allow ordinary absences to span closed periods, which do not count as timetable absence hours. Warn and require affected assignments requiring acceptance or communication to be freed before saving a closure, for past and future dates.
- Flag uncertain campus attribution for review rather than silently deciding.

## Capabilities

### New Capabilities

- `school-closures`: Dated, campus-specific school closure management and its operational effects.

### Modified Capabilities

## Impact

Administration UI, backend validation and persistence, dated absence and substitution calculations, statistics, conflict checks, backup compatibility and tests. The known 23 December 2026 closure is not automatically inserted; its campus must be selected by an administrator.
