# POT hour family

## Purpose

Apply consistent potenziamento behavior to administrator-selected activity codes while preserving each code and existing substitution records.

## ADDED Requirements

### Requirement: Family presentation
The system SHALL present an activity code selected for the POT family as POT/<code> wherever hour types are displayed, including monitors and printed exports. POT itself SHALL display as POT. Codes outside the family SHALL display without the POT prefix.

#### Scenario: Membership changes
- **WHEN** an administrator adds ALF to the family and later removes it
- **THEN** ALF displays as POT/ALF while a member and ALF after removal, including in past views

### Requirement: Family substitution semantics
Configured family hours SHALL follow POT behavior for candidate selection, class coverage and timetable operations while preserving their own codes. Independent type availability, visibility and school settings SHALL continue to apply.

#### Scenario: Same-class family hour
- **WHEN** an eligible POT/ALF hour covers its own class
- **THEN** the candidate is identified as Compresenza POT/ALF and the saved coverage category identifies ALF

#### Scenario: Other class
- **WHEN** an eligible family hour covers a different class
- **THEN** the applicable POT candidate behavior uses the original activity code

### Requirement: Existing assignments survive classification changes
Changing family membership SHALL NOT by itself delete, alter or invalidate an existing assignment, including during later reporting or revalidation. Independent actual changes that already require review SHALL continue to be handled.

#### Scenario: Remove family membership
- **WHEN** an administrator removes ALF from the family after an ALF substitution was saved
- **THEN** the saved substitution remains valid and its category is displayed as ALF

### Requirement: Coverage categories agree
The coverage chart and its table SHALL use the same separate categories and counts for POT, each family subtype and non-family types. Ordinary co-teaching without a family hour remains Compresenza.

#### Scenario: POT subtype coverage
- **WHEN** one POT and two ALF-family hours cover absences, including a same-class hour
- **THEN** chart and table both show POT as one and POT/ALF as two

### Requirement: Weekly family availability
Weekly availability SHALL count each scheduled POT-family teacher-hour once in the family total, including disabled and class-associated hours. Its enabled count SHALL respect the per-hour disabled state and the independent availability policies of applicable activities.

#### Scenario: Disabled class-associated hour
- **WHEN** a family hour with a class is disabled
- **THEN** it contributes to the total and not the enabled count

### Requirement: Long-term replacement inheritance
The existing POT inheritance behavior for long-term replacements SHALL apply to each configured family member. Saved explicit activity-hour choices SHALL remain effective; appointments without such choices SHALL exclude family hours by default.

#### Scenario: Legacy appointment
- **WHEN** ALF is in the family and an appointment has no explicit activity choices
- **THEN** its inherited timetable excludes ALF as it excludes POT

### Requirement: Mixed activity warning
A family hour with another activity SHALL retain and visibly disclose the other activity with a warning consistent with paid-availability warnings. It SHALL NOT silently discard the additional activity or count the teacher-hour twice.

#### Scenario: Family activity with office duty
- **WHEN** a POT-family activity and UTC share a timetable slot
- **THEN** the interface warns that UTC is an activity in that slot and retains the underlying codes

### Requirement: One-time legacy backfill
The existing installation's CP and CA assignment categories SHALL be backfilled to POT and ALF respectively, including saved reporting copies and managed backups. Untouched verified copies of backups SHALL be retained before conversion. Conversion SHALL preserve other assignment fields and SHALL NOT make assignments invalid.

#### Scenario: Convert managed backup
- **WHEN** an existing managed backup contains CP or CA assignments
- **THEN** a verified untouched copy is retained and the converted backup uses POT or ALF while retaining the original teacher, class and date
