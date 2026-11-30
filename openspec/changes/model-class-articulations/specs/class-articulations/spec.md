# Class Articulations

## Purpose

Represent named groups within a class so lessons and daily operations can distinguish the students involved.

## ADDED Requirements

### Requirement: Named class groups
The system SHALL support named, stable groups belonging to a parent class, with effective dates. It SHALL display group names alongside their parent class and preserve normal classes without groups.

#### Scenario: Named language groups
- **WHEN** staff configure French and German groups under 1CE
- **THEN** the system distinguishes and displays 1CE [francese] and 1CE [tedesco]

### Requirement: Lesson group scope
Staff SHALL be able to associate an effective lesson with its whole class, specified groups, or an explicitly unknown group scope. Changes SHALL preserve imported timetable data and use existing dated editing and concurrency protections.

#### Scenario: Split lessons
- **WHEN** a French lesson and a German lesson occur simultaneously for 1CE
- **THEN** each can be associated with its respective group

#### Scenario: Unknown support assignment
- **WHEN** the support teacher's group cannot be determined
- **THEN** staff can retain an unknown group association without asserting membership of both groups

### Requirement: Reviewed group associations
Group configuration SHALL require explicit staff decisions; room matches SHALL be evidence only and SHALL NOT silently assign a group. Supported exports and restores SHALL retain configuration and dated associations.

#### Scenario: Matching room
- **WHEN** a support teacher's room matches one group lesson
- **THEN** the system does not automatically save that group association

#### Scenario: Legacy data
- **WHEN** data without group configuration is opened
- **THEN** existing classes and lessons remain usable with their prior whole-class meaning

### Requirement: Import compatibility
A later timetable import SHALL retain compatible group associations and flag incompatible associations for review without silently reassigning or deleting them.

#### Scenario: Changed imported lesson
- **WHEN** a new import changes the basis of a group association
- **THEN** the system flags the affected association for review and preserves its saved information

### Requirement: Split groups in class timetable
Orari SHALL display simultaneous group lessons as distinct labelled entries in the same parent class and period cell, including each teacher and available room.

#### Scenario: French and German lessons
- **WHEN** 1CE has simultaneous French and German lessons
- **THEN** its class timetable cell shows both groups and their respective teachers

### Requirement: Shared lesson participants
Staff SHALL be able to associate a teacher's lesson with whole classes and named groups from different classes while retaining the imported lesson as evidence. The effective timetable SHALL show the shared lesson in every participating class.

#### Scenario: Whole class and articulation
- **WHEN** a French lesson includes 4BE [francese] and all of 4CE
- **THEN** it appears in both class timetables without creating an articulation for 4CE

#### Scenario: Changed shared lesson
- **WHEN** the imported lesson evidence changes incompatibly
- **THEN** the association is flagged for review and related participation remains unknown rather than being assumed absent
