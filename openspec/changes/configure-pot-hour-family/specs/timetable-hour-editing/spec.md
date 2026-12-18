# Spec Delta

## MODIFIED Requirements

### Requirement: Administrative availability policy
The timetable editor SHALL provide the per-hour enable/disable control for POT and configured POT-family types, without providing such controls for other types. Availability follows administrative type policy; a disabled family hour retains its emergency-only behavior. Existing disabled flags remain effective and are preserved during moves and edits that do not change the type.

#### Scenario: Change the type of a previously disabled hour
- **WHEN** staff explicitly change the type of an hour with a legacy disabled flag
- **THEN** the new type follows its administrative policy and the earlier saved override remains in history

#### Scenario: Disable a configured family subtype
- **WHEN** staff disable a POT/ALF hour
- **THEN** that hour follows the same disabled-hour behavior as POT and retains the ALF code
