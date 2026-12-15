# Design

## Context

The live and hosted displays share `Display.tsx`; hosted pages poll independent campus snapshots every 30 seconds. `Publisher` retains committed and pending snapshots and promotes only verified releases. Current display data contains teacher names and lesson fields but no change metadata; the renderer measures row height to paginate.

## Goals / Non-Goals

**Goals:** Make change labels consistent for later visitors and preserve atomic publication, campus isolation, accessible navigation and measured layouts.

**Non-Goals:** Removal notices, real-time publication of ordinary edits, historical change logs or publication to Cloudflare as a side effect of deployment.

## Decisions

1. **Compare committed snapshots when preparing a candidate.** For each target campus, compare the new projection with the last verified snapshot for the same Rome day. The first publication of a new day is a baseline. Carry forward flags on still-present matching lessons and flag additions or changes; keep this metadata in the candidate snapshot so it is promoted and reconciled atomically. Failed candidates do not advance the baseline. Unchanged other-campus snapshots stay byte-for-byte unchanged. Browser-only comparison was rejected because new visitors would miss earlier changes.
2. **Match by displayed teacher and period, compare visible lesson content.** A teacher's period can contain multiple lessons: compare normalized lesson multisets within each teacher/period so ordering alone is not a change. If a period's content differs and contains lessons, mark its current lessons; mark the teacher if any current lesson is marked. Removed-only periods produce no separate notice. Carry marks by teacher and period while that period still has a lesson; a removed then re-added period is newly marked. Handle duplicate names conservatively and avoid introducing private identifiers in public snapshots. Existing snapshots without metadata remain renderable; a same-day legacy committed snapshot can serve as the baseline for its next publication.
3. **Keep the shared presentation, distinguish data sources.** Published metadata supplies durable labels; the live display can render equivalent labels when available, without implying unpublished edits were published. The relative age derives from the source timestamp and refreshes independently of polling. Guard invalid and future timestamps and keep the error warning prominent.
4. **Use one navigation state machine.** Keyboard and visible touch buttons move pages and restart a 15-second deadline. MANUALE and its countdown remain alongside page context; explicit and focus pauses continue to take precedence at expiry. Preserve the existing automatic countdown and valid page on refresh; avoid hijacking arrows in interactive controls and clean up timers/listeners. Single-page displays do not offer unnecessary navigation.
5. **Reserve measured space for the instructions card.** Use existing palette tokens with a readable accent, relative update and NUOVO labels sharing a color. Keep the date, schedule notes and pagination visible, and remeasure tables on viewport and content changes. Provide a usable mobile layout with touch targets rather than squeezing desktop tables into a fixed viewport.

## Risks / Trade-offs

- [Teacher names are not stable identifiers and can collide] → Compare conservative grouped visible data; cover duplicates and renames in tests without publishing extra identifying information. A rename may reasonably appear as new.
- [Legacy snapshots and deployment timing] → Accept absent metadata; do not treat all rows as new. Hosted interface updates on the next publication and already-open clients require a reload for shell changes.
- [Extra card and labels reduce room] → Include them in measurement and validate dense displays at monitor and mobile sizes, with no clipped notes or controls.
- [Publication verification uncertainty] → Reuse existing pending/reconciliation flow and compare only against the verified committed snapshot after reconciliation.

## Migration Plan

Deploy the application using the established deployment script after isolated verification. Existing public snapshots remain valid; the new static shell and metadata reach Cloudflare on the next authorized publication. Verify the deployed release using read-only checks. Rollback uses the established coordinated recovery procedure; no automatic data restoration or production behavioral test is introduced.
