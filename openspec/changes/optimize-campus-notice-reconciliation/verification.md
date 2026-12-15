# Verification: request-local timetable reuse

The scoped-date plan remains incomplete. To preserve cleanup of pre-existing stale notices, the implementation keeps the broad sweep for dates with stored notice metadata, and skips dates without metadata. In a separate optimization, the entries endpoint reads timetable history once and uses one resolved dataset per edited date; the day endpoint also reads history once. State, statistics, attachments and concurrency checks remain in their existing transactions.

On a temporary SQLite online backup of the isolated production-data copy, 24 December single-day entry and removal each made 8 document reads and 9 dataset resolutions (6 historical notice dates). The preceding measurement on the same kind of isolated copy observed 33 document reads and 10 dataset resolutions for a save. Median save changed from approximately 987 ms to 737 ms, removal from 973 ms to 712 ms, and refresh from 649 ms to 504 ms; each operation used three samples (refresh six). These separate runs are indicative, not a controlled production benchmark.

The affected backend suite passed 99 tests, and an additional test confirmed one timetable-history read per save and refresh. The isolated Compose project was rebuilt with a unique data directory and port; its mount, testing endpoint and red testing ribbon were verified, then the project was stopped. The saved isolated database copy is excluded from the build context.

Deployed as `incoming-20261202T171338-67004`. The deployment script verified the recovery snapshot, running image, HTTPS production environment, source marker and frontend. No production behavioral writes were used.

## Reuse across historical notice checks

The existing date-boundary-aware timetable resolver is now shared by historical notice reconciliation and statistics synchronization within a single save. All saved notices, including unrelated stale notices, remain checked. The day refresh reuses its already-resolved timetable for reference checks. Against the isolated copy, cached and independently computed datasets matched on all 54 assignment dates. In a separate three-sample run, each save/removal used 8 document reads and 5 dataset constructions; median save was 642 ms and refresh 472 ms. Measurements are indicative, not a production latency guarantee.

The affected 93-test regression suite passed after correcting a test-code error in the first run. The isolated test project was rebuilt and its mount, testing endpoint and red ribbon verified, then stopped.

Deployed as `incoming-20261202T185344-86923`. The deployment script verified the recovery snapshot, running image, HTTPS production environment, source marker and frontend. No production behavioral writes were used.
