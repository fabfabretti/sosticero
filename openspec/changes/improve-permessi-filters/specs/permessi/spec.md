# Spec Delta

## ADDED Requirements

### Requirement: Independent permit section filters
The dated permit and manual balance sections SHALL each provide independent searchable teacher, creator and recovery status filters, a result count and a reset action. Filter changes SHALL apply immediately and combine within their section. The dated section SHALL return to its first page on filter changes.

#### Scenario: Independent filters
- **WHEN** a user selects a teacher in one section and a creator in the other
- **THEN** each section shows only records matching its own filters and its own count
- **AND** clearing either section's filters leaves the other section unchanged

#### Scenario: No matching records
- **WHEN** filters match no records in a section
- **THEN** the section shows an explanatory empty state and a way to clear its filters

### Requirement: Recovery status filters
Both sections SHALL offer all, fully recovered and still to recover statuses. Dated permits SHALL also offer expired outstanding permits. A record is fully recovered when no hours remain; otherwise it is still to recover, including expired outstanding permits.

#### Scenario: Filter outstanding permits
- **WHEN** the user selects ancora da recuperare
- **THEN** records with remaining hours are shown, including expired dated permits
- **AND** fully recovered records are excluded

### Requirement: Manual balance creator attribution
Manual balances SHALL retain their original creator identity using the dated permit attribution semantics. New balances SHALL record the signed-in creator, and edits SHALL preserve the creator. Existing installation balances SHALL be attributed to Fabiola Fabretti's account; an unverified or ambiguous account MUST NOT be guessed.

#### Scenario: Edit and rename
- **WHEN** another user edits a balance and its creator's account is renamed
- **THEN** the balance remains linked to the original account and displays its current name using the existing fallback behavior

#### Scenario: Existing balance
- **WHEN** the existing installation is upgraded with Fabiola Fabretti's account verified
- **THEN** previously unattributed manual balances are attributed to that account without changing their hours or recoveries

### Requirement: Manual balance attribution portability
Manual balance creator attribution SHALL survive supported backup and archive round trips. Older data lacking attribution SHALL remain valid, and restoring such data SHALL NOT invent an author.

#### Scenario: Restore older data
- **WHEN** a legacy archive without manual balance creators is imported
- **THEN** balances remain readable with an unknown creator rather than an invented one

### Requirement: Completed manual balance presentation
Fully recovered manual balances SHALL use the same strikethrough presentation as fully recovered dated permits, while action controls remain usable.

#### Scenario: Complete balance
- **WHEN** a manual balance has no hours left to recover
- **THEN** its data cells are struck through and its actions remain available

### Requirement: Filtered permit report
The permit report SHALL include all matching rows from each section according to that section's current filters, regardless of pagination. It SHALL identify active filters and explicitly indicate sections with no matching records.

#### Scenario: Print independent selections
- **WHEN** a user prints with different filters in each section
- **THEN** the report includes each section's matching records and its active filters, including matches beyond the visible page

### Requirement: Compact dated permit cells
The dated register SHALL display permit date and hours together, with request date separate. Days remaining SHALL appear with outstanding hours, including a clear expired indication. Permit date, request date and days remaining SHALL remain sortable, with missing dates last.

#### Scenario: Missing request date
- **WHEN** a permit has no request date
- **THEN** its permit date cell shows the permit hours and the separate request date cell indicates the missing date
