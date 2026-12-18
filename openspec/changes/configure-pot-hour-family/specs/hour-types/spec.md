# Spec Delta

## ADDED Requirements

### Requirement: Explicit POT family membership
Administrators SHALL be able to select imported activity codes as POT-family members independently of other type controls. POT SHALL be the family base. No other code SHALL be enrolled automatically, including on upgrade, import or restore of data without family settings.

#### Scenario: School chooses its own codes
- **WHEN** an administrator marks CPO as POT family
- **THEN** CPO retains its original code and existing availability, visibility and school settings while following family behavior

#### Scenario: Existing installation upgrades
- **WHEN** existing policies have no family classification
- **THEN** only POT is in the family until an administrator explicitly selects other codes

### Requirement: Portable family configuration
Family membership SHALL persist through restarts, timetable imports and supported backup and archive round trips. Invalid family data SHALL be rejected atomically.

#### Scenario: Restore configured family
- **WHEN** a compatible archive containing an explicit family is restored
- **THEN** its selected family memberships are restored with the other type settings
