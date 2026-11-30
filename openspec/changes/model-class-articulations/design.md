# Design

## Context

Imported datasets store lessons by teacher, weekday and period with a list of class labels. Class-out records use those labels and substitution keys include teacher, period and class; candidate eligibility compares class, campus and room. Timetable versions, dated overrides and existing assignments make in-place relabelling unsafe. See proposal and delta specifications for the intended behavior.

## Goals / Non-Goals

**Goals:** Add the smallest explicit class/group relationship that can be used consistently in absence, coverage and existing timetable workflows, preserving history and uncertain data.

**Non-Goals:** Student rosters, automatic identification of all articulations, physical room arrangements, or configuring 4AE/4RIM in the initial rollout.

## Decisions

1. **Stable groups and explicit scope.** Keep parent class identifiers and add stable group IDs, names and effective intervals. A lesson's class scope is whole, explicit group set, or unknown. Labels are derived for display rather than parsed as identifiers. This supports 4AE/4RIM and language groups without hard-coded rules; string suffixes alone cannot reliably represent identity or parent relationships.
2. **Separate dated overlay.** Preserve imported data; associate group scopes with timetable cells through a dated, validated overlay using existing effective timetable and override patterns. Include enough imported-cell basis to detect changed imports and suspend conflicting mappings for review. Manual support edits and moves must carry or explicitly resolve group scope. Default pre-existing lessons to whole class; explicitly unknown split-hour support remains distinct from whole class.
3. **Use one scope calculation.** Resolve a lesson scope to its constituent groups, subtract the groups absent for the period, and use the remaining scope for coverage, availability, entry/exit and candidate validation. If no group remains, no coverage row is needed and existing release rules apply. If every group remains, display the parent class; if only some remain, display those groups. For example, a whole-class lesson with francese out and its teacher absent needs coverage for tedesco. Unknown scope is not an empty set: retain the coverage need as unresolved and do not infer release or same-group matching. Multiple independently recorded parent/group absences combine by hour without deleting either entry.
4. **Separate candidate relationship.** Other-group teachers remain occupied with their own lesson and are shown as Compresenza articolazione, including their group. Apply the existing type visibility, availability and exceptional-confirmation mechanism; absence, double booking and campus restrictions remain enforced. Do not infer physical arrangements. Same-group co-teaching retains current behavior.
5. **Preserve records and identity.** Generate stable group-specific row identities without reusing a whole-class assignment key for a different scope. Keep historical keys readable and flag mismatches for review rather than rewriting. Version portable archives and validate references atomically; old archives load with no groups. Protect restores and rollback: take normal deployment backup and do not run an old binary against group-aware records unless restored from a compatible pre-change backup.
6. **Human confirmation of evidence.** Provide an uncomplicated way to configure named groups and assign lesson scope; room matching is a suggestion only. The seven pairs listed in the proposal are confirmed by the user; validate their current lesson slots before configuring them. Do not infer additional group assignments or unknown support groups.

## Risks / Trade-offs

- [Incomplete group scopes] → Show unknown explicitly and conservatively avoid releasing or matching support; ask staff to resolve it.
- [A changed timetable invalidates mapping or assignment] → Preview/flag and retain affected records for review.
- [Group-out and boundary rules diverge across consumers] → Share scope evaluation and test parent, partial, all-groups and mixed-hours cases.
- [Same-name or future group changes] → Stable IDs and date intervals keep labels separate from references; reject ambiguous or dangling references.

## Migration Plan

Ship schema-compatible defaults with no inferred operational data. Validate group-aware archive round trips and older archives on isolated data, then deploy using the established deployment procedure. Configure the seven user-confirmed pairs after verifying the applicable effective timetable and previewing affected records. Roll back using a compatible backup; do not silently downgrade group-aware state.

## Shared lessons across classes

A dated lesson scope can add another participating class to an existing teacher slot. Its group IDs select that class's articulations; an empty group list means its whole class, and null remains unknown. The scope retains the unmodified imported lesson as evidence. Resolution adds confirmed participants to the effective lesson and conservatively marks a related changed or moved source as unknown. One absent teacher's shared lesson produces one coverage commitment listing its present participants; student-group activity records retain their separate uncertain attendance and review rules.
