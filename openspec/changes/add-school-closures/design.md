# Design

## Context

The domain derives absences from manual entries, permits and continuous staffing absences. Substitution rows use those results, while statistics retain dated facts and paid summaries also read saved assignments directly. Campus is generally tied to a dated lesson or captured assignment context; it cannot safely be inferred from a teacher alone.

## Goals / Non-Goals

**Goals:** Keep dated closure rules consistent across entry, demand and reports, including historical recalculation and campus-specific cases.

**Non-Goals:** Automatically create the December closure, change production records, import a holiday calendar, or silently remove historical records.

## Decisions

- Store explicit date, campus and period selections as validated school data, with an empty default for older archives. Include them in normal backup/restore and concurrency protection. This avoids changing recurring timetables and allows removal to restore normal calculations.
- Resolve each affected commitment using its dated, captured campus context where available. Do not blanket-filter a teacher across campuses. Unknown location is surfaced and blocks potentially conflicting closure changes; guessing would distort counts.
- Apply the rule at shared operational boundaries and update downstream consumers, rather than only hiding rows in the UI. Recompute affected dated statistics and inspect direct assignment-based counts and availability. Preserve existing context and records.
- Validate closure creation or expansion transactionally against affected assignments requiring acceptance or communication and return actionable warnings. Once these are freed, remove affected ordinary assignments in the same transaction. Keep the same protection for past and future dates. Absences can span closed periods; exclude those periods from the derived calculation.
- For whole-day closures cover all supported timetable periods; edits and removal recalculate affected dates. Avoid automatic production entry because the campus for the known case has not been specified.
- Permit records and their balances remain as entered. Flag any permit period overlapping the scheduled campus closure in the existing Permessi warning UI, so operators can correct exceptional records themselves.

## Risks / Trade-offs

- Historical records and cross-campus commitments may lack an unambiguous location → identify them explicitly and block a potentially conflicting change rather than guess.
- Continuous absences are derived rather than individually entered → exclude matching closed commitments while preventing inconsistent newly entered records; verify cross-campus cases.
- Statistics and financial views have different data paths → cover both derived facts and direct assignment consumers with focused tests.

## Migration Plan

Default existing installations and older backups to no closures. Deploy with the normal recovery snapshot and read-only checks; rollback must follow the existing coordinated recovery procedure. No historical closure is inserted automatically.
