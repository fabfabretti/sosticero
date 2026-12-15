# Proposal

## Why

A teacher who declared paid availability can be difficult to find when the period overlaps a ricevimento, and the current generic occupied label does not explain the conflict.

## What Changes

- Show eligible paid candidates with a ricevimento in the normal paid group, with an “A ricevimento” warning consistent with existing candidate labels.
- Treat a ricevimento alone as a warning, without the exceptional assignment confirmation; preserve exceptional handling for other occupied activities and existing hard restrictions.
- Include these candidates in availability consultation with the same warning.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-selection`: Paid availability remains selectable when a ricevimento overlaps, with a specific warning.

## Impact

Paid eligibility and validation, candidate ordering and presentation, availability consultation, and focused backend and frontend tests. No data migration is expected.
