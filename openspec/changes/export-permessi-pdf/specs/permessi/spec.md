# Spec Delta

## ADDED Requirements

### Requirement: Export the complete permit register as PDF
Permessi SHALL offer a downloadable PDF containing every saved dated permit and manual balance, independent of the author filter and current page. The document SHALL identify the register and generation date and distinguish dated permits from manual balances.

#### Scenario: Filter and pagination do not limit export
- **WHEN** a user exports while an author filter is active and the register spans multiple pages
- **THEN** the PDF includes all dated permits from every author and every page
- **AND** it includes all manual balances

#### Scenario: Empty register
- **WHEN** the register contains no dated permits or manual balances
- **THEN** the PDF action is unavailable or explains that there is nothing to export

### Requirement: Permit report content
For dated permits the PDF SHALL show teacher, teaching campus, author, permit date, optional request date, permit periods, recovery deadline, recovery details, remaining hours and expired status. For manual balances it SHALL show teacher, total hours, recovered hours, recovery details and remaining hours.

#### Scenario: Recovery history
- **WHEN** a dated permit has linked substitution recoveries and manual recoveries
- **THEN** the report includes each recovery's available date and period or manual recovery note
- **AND** it shows the saved remaining hours and clearly marks expired outstanding hours

#### Scenario: Historical manual balance
- **WHEN** a manual balance has linked recoveries
- **THEN** the report includes each recovery date and period alongside its totals

### Requirement: Reliable printable permit report
The PDF SHALL present all included content legibly across pages without silent truncation, and repeat enough context to identify continued sections. Export SHALL use a consistent saved-data snapshot and SHALL NOT change operational data. If generation fails, the user SHALL receive an error instead of an incomplete download.

#### Scenario: Long report and recovery notes
- **WHEN** the report contains enough records or recovery detail to exceed one page
- **THEN** all content remains readable across pages and the relevant section and column headings are identifiable

#### Scenario: Unavailable or changing data
- **WHEN** initial data is unavailable or a save is in progress
- **THEN** export is unavailable until a consistent saved snapshot is ready

### Requirement: Consistent export interaction
The export action and its feedback SHALL follow the application's existing visual, interaction and accessibility patterns, including responsive layouts and supported themes.

#### Scenario: Use export in Permessi
- **WHEN** a user accesses the export action, including on a narrow screen or in a supported theme
- **THEN** its controls, states and feedback are consistent with the rest of the application and remain accessible
