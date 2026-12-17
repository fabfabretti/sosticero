# Design

## Context

`Display.tsx` is shared by the internal and published boards. It currently places all instructions and pagination in one lower card, while available table height is measured dynamically. The existing public-display-usability specification is in the completed but unarchived `improve-public-display-navigation` change; coordinate its eventual archive so both changes' requirements are preserved.

## Goals / Non-Goals

**Goals:** Make the information scannable at monitor distance and keep the public destination consistent across both display modes.

**Non-Goals:** Redesign mobile layouts or alter publication, data, or pagination behavior.

## Decisions

- Use two adjacent lower cards on desktop: notes with a red status ribbon and strong keyboard instruction, and a phone card with QR and address. Keep the existing signature reminder, update explanation and pagination. Removing only the paper-board update sentence preserves useful information.
- Generate the QR locally as SVG with `qrcode.react`, encoding the fixed public site root, not the current browser origin or campus URL. This avoids an external QR service and remains correct on internal monitors. Keep a white quiet zone and sufficient size for real-world scanning; display the same root address without punctuation.
- Retain the existing measured table area and rotation logic. Test the new lower area's height against typical monitor resolutions with class notes and multiple pages; extra card height can otherwise reduce rows per page or obscure content.
- The general site's existing destination must be checked to ensure it offers the intended campus selection; do not silently substitute a campus-specific route. Published frontend assets reach the hosted site at its next publication.

## Risks / Trade-offs

- [QR too small or low contrast on a monitor] → Use a high-contrast white-backed code with quiet zone and verify scanning at practical viewing distance.
- [More footer height reduces table capacity] → Check supported desktop viewports and keep cards compact while retaining legibility.
- [Two unarchived changes use the same capability] → Reconcile their requirements in archive order; do not drop existing navigation requirements.

## Migration Plan

Deploy the application normally after isolated verification. Publish the hosted display separately through the existing explicit publication workflow when authorized; a normal deployment alone does not publish teacher snapshots. Roll back the frontend through the established deployment procedure if needed; no data migration is involved.
