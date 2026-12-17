# Public Display Usability

## Purpose

Help teachers understand and navigate the substitution board and open its public site on a phone.

## ADDED Requirements

### Requirement: Clear display instructions
Both display modes SHALL show a notes card with a prominent horizontal red ribbon bearing white “SISTEMA IN TEST” text, a reminder to sign completed substitutions on the paper board, and the prominent instruction “USA ← → SULLA TASTIERA PER SFOGLIARE LE PAGINE”. The card SHALL NOT state that the paper board will be updated by the end of the day.

#### Scenario: Teacher views either display
- **WHEN** a campus board is displayed
- **THEN** the experimental status, signature reminder and keyboard navigation instruction are visible
- **AND** the removed paper-board update sentence is absent

### Requirement: Phone access to the general site
Both display modes SHALL show a separate phone-access card titled “Visualizza il tabellone sul cellulare”, with a scannable QR code linking to `https://sosticero-dalcero.pages.dev` and the address `sosticero-dalcero.pages.dev` underneath without trailing punctuation.

#### Scenario: Scan either campus monitor
- **WHEN** a teacher scans the QR code on either campus board
- **THEN** the phone opens the general public site rather than a campus-specific or internal URL

#### Scenario: Copy the address
- **WHEN** a teacher copies the displayed site address
- **THEN** it contains no trailing sentence punctuation

### Requirement: Desktop display coexistence
The lower cards SHALL coexist with readable tables, class schedule notes and pagination at supported desktop monitor sizes without clipping or obscuring them. Existing page rotation and keyboard navigation SHALL continue to work.

#### Scenario: Multiple pages and class notes
- **WHEN** a desktop board shows multiple pages and class schedule notes
- **THEN** the cards, notes, page indicator and table remain visible and keyboard navigation works
