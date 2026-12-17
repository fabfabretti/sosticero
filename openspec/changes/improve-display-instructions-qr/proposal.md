# Proposal

## Why

Teachers miss the navigation and experimental-status messages, and punctuation after the public address can be copied as part of the link. A clearer display and scannable link will make the board easier to use.

## What Changes

- Split the lower information area into a notes card and a phone-access card, with a red, white-text SISTEMA IN TEST ribbon.
- Prominently instruct users to use the keyboard arrow keys to browse pages; retain the paper-signature reminder and remove the sentence about when the paper board is updated.
- Show a QR code for the general public site and the site address without trailing punctuation.
- Preserve readable tables, schedule notes and pagination at desktop monitor sizes; mobile layout refinements are deferred.

## Capabilities

### New Capabilities

- `public-display-usability`: Clear display instructions and access to the public board. This builds on the unarchived `improve-public-display-navigation` change, whose capability is not yet in the main specs.

### Modified Capabilities

None.

## Impact

The shared public and internal display component, its styles and frontend tests change. A client-side QR dependency may be added. Published display changes become visible when the public site is next published. No API or operational data changes are required.
