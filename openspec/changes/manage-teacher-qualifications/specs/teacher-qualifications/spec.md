# Teacher qualifications

## Purpose

Allow administrators to maintain each teacher's qualification for reliable paid substitution budget calculations.

## ADDED Requirements

### Requirement: Administer teacher qualification
Administrators SHALL see and edit each teacher's laureato or diplomato qualification in Gestione docenti, including imported and managed teachers. A saved choice SHALL remain associated with that teacher independently of subsequent role or CdC changes.

#### Scenario: Correct a support teacher
- **WHEN** an administrator changes a sostegno teacher's qualification to diplomato and saves
- **THEN** Gestione docenti displays diplomato for that teacher
- **AND** a subsequent role or CdC change does not alter the saved qualification

### Requirement: Qualification on creation
The Nuovo docente and new long-term supplente workflows SHALL prefill a qualification using the new person's own inputs and permit the administrator to change it before saving. The initial rule SHALL match existing pricing: ITP defaults to diplomato and other roles to laureato.

#### Scenario: Create a substitute
- **WHEN** an administrator creates a sostegno supplente for an ITP teacher
- **THEN** the supplente initially has laureato selected from their own role, not the replaced teacher's classification
- **AND** the administrator can select diplomato before saving

#### Scenario: Preserve a manual selection
- **WHEN** an administrator manually selects a qualification while creating a teacher and subsequently edits their role or CdC
- **THEN** the manual selection remains until the administrator changes it

### Requirement: Preserve existing classifications
Existing teachers SHALL receive a persistent initial qualification from their existing economic override when one exists, otherwise from the existing pricing rule. Initialization SHALL be repeatable without overwriting a saved qualification or altering existing operational records and rates.

#### Scenario: Migrate an exception
- **WHEN** an existing sostegno teacher has a diplomato economic override
- **THEN** their initial saved qualification is diplomato
- **AND** existing configured budgets and rates remain unchanged

#### Scenario: Initialize a teacher without an override
- **WHEN** an existing ITP teacher has no economic override
- **THEN** their initial saved qualification is diplomato
- **AND** subsequent changes to their role do not change it

#### Scenario: Reprice historical assignments during migration
- **WHEN** a teacher had different roles on historical assignment dates
- **THEN** migration uses their existing override or current role to establish one qualification
- **AND** all their saved paid assignments are recalculated using that qualification

### Requirement: Price using saved qualification
Banca Ore SHALL use the saved teacher qualification and the assignment's sede rate for paid substitutions. Saving a qualification change SHALL recalculate existing and future saved paid assignments and budget totals, retaining the existing treatment of missing rates.

#### Scenario: Correct the budget
- **WHEN** a teacher with paid assignments is changed from laureato to diplomato
- **THEN** their affected assignments and Banca Ore totals use the applicable diplomato rates

### Requirement: Portable qualifications
Qualifications SHALL survive operational backups and archive export and restoration. Older supported data without qualifications SHALL initialize them using the existing override and default rule without replacing unrelated records.

#### Scenario: Restore older data
- **WHEN** a supported archive without saved qualifications is restored
- **THEN** its existing economic overrides and teacher roles determine the initial qualifications
- **AND** unrelated operational data remains intact
