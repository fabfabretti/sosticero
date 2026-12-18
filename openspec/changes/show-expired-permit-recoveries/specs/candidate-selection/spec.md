# Spec Delta

## MODIFIED Requirements

### Requirement: RP eligibility and category precedence
Teachers with date-eligible permit capacity SHALL be offered as RP (Recupero permesso) in otherwise unscheduled hours. When the administrator enables expired recoveries, outstanding expired capacity SHALL also be offered and assignable with a Scaduta warning. Normal availability SHALL retain its category and SHALL NOT consume permit hours. RP SHALL NOT override scheduled activities, absence, retirement, double booking or unsafe campus transfers. Existing candidate profiles SHALL remain visible.

#### Scenario: Free teacher with debt
- **WHEN** a teacher has an eligible outstanding hour and no commitment in the selected period
- **THEN** the teacher appears with the RP badge and remaining eligible hours

#### Scenario: Normal availability wins
- **WHEN** a teacher with debt is available through POT, manual availability or automatic class-out release
- **THEN** their existing category applies and assignment consumes no permit hour

#### Scenario: Hard restrictions remain
- **WHEN** a teacher with debt is absent, retired, already assigned elsewhere in the period or has a scheduled activity
- **THEN** RP cannot be used to bypass the restriction

#### Scenario: No eligible debt
- **WHEN** all permit hours are recovered or expired and the setting is disabled
- **THEN** no new RP assignment is offered or accepted

#### Scenario: Expired recovery enabled
- **WHEN** the administrator enables the setting and a free teacher has an outstanding expired permit
- **THEN** the teacher is offered for RP and the selected expired permit is marked “Scaduta”
- **AND** assigning the teacher consumes one hour from that permit

#### Scenario: Setting disabled after assignment
- **WHEN** the setting is disabled after an expired recovery was assigned
- **THEN** the existing assignment and its permit link remain valid and can be reloaded and removed

#### Scenario: Expired and unexpired debt
- **WHEN** both unexpired and expired outstanding permits are available
- **THEN** an unexpired permit is selected first and “Scaduta” is shown only when the selected permit is expired

## ADDED Requirements

### Requirement: Expired recovery configuration
Administrators SHALL be able to enable or disable “Mostra ore da recuperare scadute” in shared configuration. The setting SHALL default to disabled and persist across restarts. Only administrators SHALL change it.

#### Scenario: Default behavior
- **WHEN** no setting has been saved
- **THEN** expired permit hours are not offered for new RP assignments
