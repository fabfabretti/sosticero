# Proposal

## Why

A teacher's qualification cannot reliably be inferred from their timetable role: some sostegno teachers are diplomati. Administrators need to record it with the teacher and use it for paid substitution budgets.

## What Changes

- Show and edit each teacher's laureato/diplomato classification in Amministrazione → Gestione docenti, including creation of a docente or long-term supplente.
- Initialize existing teachers from their current economic override, otherwise from the current role-based rule; initialize new teachers from their own role and CdC inputs. Persist the chosen value independently of later role or CdC changes.
- Use the saved classification for Banca Ore pricing and recalculate existing paid assignments when it changes. Preserve existing configured rates and overrides during migration.
- Consolidate classification editing in teacher administration, leaving budget and rate configuration in its existing location.

## Capabilities

### New Capabilities
- `teacher-qualifications`: Persistent teacher qualification administration and its use in paid substitution pricing.

### Modified Capabilities

## Impact

Teacher administration, staffing and teacher identity storage, paid finance and recalculation, imports and restoration, related APIs, tests and documentation. No changes to role-based scheduling or payroll integration are intended.
