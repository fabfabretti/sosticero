# Proposal

## Why

Automatic page rotation makes it hard for teachers to find and read their assignments, while the current update time and paper-signature reminder are easy to miss. People also need to recognize newly published changes and know how to view the board on a phone.

## What Changes

- Add previous/next keyboard navigation and touch-accessible controls, with a 15-second manual hold and a clear countdown before automatic rotation resumes.
- Display a prominent relative update age and mark lessons added or changed since an earlier publication that day, retaining their labels until the Rome day ends.
- Add a coherent, visible instructions card explaining navigation, experimental status, the paper-signature reminder and the public phone address.
- Preserve independent campus publication, existing pause controls, stale-data warnings and responsive table fitting.

## Capabilities

### New Capabilities

- `public-display-usability`: Navigation, freshness, daily change highlights and visitor instructions for the shared substitution display.

### Modified Capabilities

None in the current main spec inventory. The completed `publish-display-to-cloudflare` change describes the existing display and publication contracts; this proposal extends those behaviors.

## Impact

The shared display renderer, layout, rotation logic, published snapshot preparation and associated tests and documentation are affected. Published snapshot metadata must remain compatible with older snapshots and preserve the existing atomic publication and per-campus isolation guarantees. Deployment updates the application; the hosted shell is updated on a subsequent publication.
