# Interface design system

Use the existing Sosticero interface as the source of truth. Before styling a new screen or changing an existing one, check `frontend/src/tokens.css`, `frontend/src/ui.css` and a comparable screen. Reuse an existing class or component first. Change shared styles when the same correction belongs everywhere; add page-specific CSS only for a genuinely different layout or domain-specific control. Do not copy a button, field, surface or color into a new local skin.

## Foundations

- Colors and theme behavior belong in `tokens.css`. Use semantic tokens such as `--bg`, `--surface`, `--surface-2`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--accent`, `--accent-fg`, and the `warn`, `danger` and `info` variants. Existing short aliases remain supported. Use `--c` and `--s` only for campus identity. See [UI colors](ui-theme.md) for contrast rules, theme fallback and paper/display exceptions.
- Typography inherits the app font from `style.css`. Within `ui-page`, use the existing heading hierarchy and `.sub` for secondary text. Avoid creating a new type scale for an individual feature.
- Shared spacing, control height, radius and form width are the `--ui-*` variables in `ui.css`: 8px gaps, 12px field gaps, 16px panel padding and 36px controls, increasing to 44px on narrow or coarse-pointer devices. Use `--control-radius` for ordinary controls. Page-specific layout may need different dimensions; do not override the shared values just to distinguish a feature visually.

## Building screens

| Need | Existing pattern |
| --- | --- |
| Ordinary page / compact area | `ui-page` / `ui-scope`; the latter exposes shared controls without changing headings and fields |
| Page width and outer padding | `ui-content-page` for ordinary full-width pages; centers content up to 1600px and uses the same responsive padding. |
| Buttons | `ui-button`; add `ui-button-primary` for the main action or `ui-button-danger` for destructive emphasis. Group with `ui-actions`. |
| Fields | Native, labelled input/select/textarea inside `ui-page`; use `ui-form` and `ui-field` for stacks and groups. |
| Panels and tables | `ui-surface` and `ui-table`; add a horizontal scroll container for wide tables. |
| Feedback | `ui-notice` with `role="status"`; add `ui-notice-error` and `role="alert"` for errors. Use the existing `Loading` components for pending operations. |
| Repeated behavior | Reuse existing components such as `SettingsGroup`, `ClassificationChoices`, `TeacherPicker`, and `AttachmentField` where appropriate. |

Use one clear primary action per context; secondary actions use the neutral button. Preserve visible focus, disabled and selected states; use native controls and accessible labels. Do not convey state by color alone. Check long content, keyboard navigation, light and dark themes, and narrow and desktop layouts. Respect reduced motion and print rules when relevant.

Place print and export actions at the top right of the page heading as underlined text using `stats-actions`; use the same presentation for report preview actions. Group ordinary filters in a `ui-surface ui-filter-panel` panel.

Use “Genera PDF” for a direct PDF download and “Stampa report” for a report preview; add the campus or content when needed. Use “Stampa / PDF” for the browser print action inside a preview.

## Boundaries and maintenance

The compact Supplenze planner, timetable cells, public display, charts and paper/PDF output have purpose-specific layouts. Preserve those distinctions, but reuse shared tokens and controls wherever they fit. See [Settings styling](settings-styling.md) for implementation details and planner boundaries.

When reviewing consistency, inspect office and teacher sign-in, Supplenze, Orari, Permessi, Banca ore, Inbox, Statistiche, administration and their dialogs and report previews. Compare ordinary controls, feedback, selected states and spacing; also review the public display and printed output against their own requirements. A `ui-button` or `ui-notice` must be inside `ui-page` or `ui-scope` so its shared variables and styles apply.

If the existing system cannot meet a real need, extend the shared primitive rather than duplicating it, document the new variant here, and check its existing callers in both themes and on small screens. Record any deliberate exception alongside the affected code or documentation. This guideline is a review rule, not an automated guarantee: existing legacy styles should be consolidated when they are touched and can be verified safely.
