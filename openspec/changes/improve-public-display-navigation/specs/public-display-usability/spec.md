# Public Display Usability

## Purpose

Help teachers navigate the public substitution board, understand its freshness and notice changes made during the school day.

## ADDED Requirements

### Requirement: Manual page navigation
When multiple pages are available, both display modes SHALL support previous and next navigation with left and right arrow keys and accessible visible touch controls. Navigation SHALL wrap between the first and last pages.

#### Scenario: Navigate backward from the first page
- **WHEN** a viewer presses the left arrow on the first of several pages
- **THEN** the last page is displayed

#### Scenario: Use a phone
- **WHEN** a viewer activates the next-page control on a touch device
- **THEN** the next page is displayed without requiring a keyboard

### Requirement: Temporary manual hold
Each manual page movement SHALL suspend automatic rotation for 15 seconds from the latest movement. The bottom row SHALL show a centered countdown and MANUALE with the current page and page count. Automatic rotation SHALL resume after the hold unless the existing explicit pause or focus pause remains active.

#### Scenario: Repeated navigation
- **WHEN** a viewer navigates again before the 15-second hold expires
- **THEN** the hold and countdown restart for 15 seconds

#### Scenario: Explicit pause remains active
- **WHEN** the manual hold expires while the viewer has explicitly paused rotation
- **THEN** rotation remains paused until resumed

### Requirement: Understandable snapshot freshness
The display SHALL show a prominent centered relative update age in the header, updated as time passes. Hosted displays SHALL use the campus snapshot publication time rather than the poll time. Failure and stale-data warnings SHALL remain visible.

#### Scenario: Time passes without a publication
- **WHEN** a published snapshot is three minutes old
- **THEN** the display indicates that it was updated three minutes ago

### Requirement: Day-long publication change labels
For each campus, the first successful publication of a Rome calendar day SHALL establish an unmarked baseline. Later successful publications SHALL mark added or changed displayed lessons and their teachers with NUOVO; labels on still-present marked lessons SHALL persist through subsequent same-day publications. The next Rome day SHALL start a new baseline. Removed lessons SHALL NOT generate a separate notice.

#### Scenario: A change survives another publication
- **WHEN** an assignment changes after the baseline and a later same-day publication leaves it unchanged
- **THEN** the assignment and its teacher remain marked NUOVO

#### Scenario: A viewer opens the board later
- **WHEN** a viewer opens the public board after a change was published
- **THEN** the same current-day labels are visible without requiring earlier browser history

#### Scenario: Publication fails
- **WHEN** a candidate publication fails before activation
- **THEN** it does not become the baseline for subsequent comparisons

### Requirement: Display instructions
Both display modes SHALL show a readable, visually prominent instructions card identifying the system as experimental, reminding staff to sign the paper board, explaining navigation and giving the public pages.dev address for phone access. The card SHALL coexist with class schedule notes, pagination and readable tables on supported viewport sizes.

#### Scenario: Teacher views the board
- **WHEN** the board is displayed
- **THEN** the instructions and phone address are visible alongside the signature reminder and experimental status

### Requirement: Existing snapshots remain readable
Snapshots without change metadata SHALL render normally without fabricated NUOVO labels. Publication of one campus SHALL preserve the other campus's committed snapshot and labels unchanged.

#### Scenario: Earlier snapshot is served
- **WHEN** a current-day snapshot created before this change is displayed
- **THEN** its assignments remain readable without new labels
