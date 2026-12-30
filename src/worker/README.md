
## Release 1 local maintenance

Use pnpm worker:maintenance with one operation from deadlines, learning, credentials, assignments, grants, notices, reviews or retention. Set PHASE15_MIGRATION_ENVIRONMENT=test, PHASE15_TEST_URI to a loopback MongoDB replica set and PHASE15_TEST_DATABASE to a disposable vc_test_ name with 26 lowercase hexadecimal characters. Run the local migrations first. Email delivery is disabled in this command.

The worker claims one operation with a five-minute lease. A failed operation backs off and parks after five failures. Inspect vc_local_jobs for the outcome. Repeat bounded calls for additional pages. The reviews operation creates quarterly staff review, overdue emergency review and profile hold review tasks. Retention only removes expired notifications from disposable databases. The existing audit checkpoint and verification services require their own signing and anchor configuration. No production schedule is registered.

## Release 1 dispatcher

POST /api/internal/maintenance?job=NAME requires MAINTENANCE_ENABLED=true, an explicit comma-separated MAINTENANCE_JOBS allowlist and a dedicated bearer secret of at least 32 characters. The supported list is in handlers/maintenance.ts. One request runs one bounded operation. An unavailable dispatcher returns 404, an unapproved operation returns 403 and operational failure returns 503. No schedule is installed. Keep the local CLI restricted to disposable test databases.

The sample operation accepts a bounded JSON object containing status, durationMs and optional availability and dbFailed booleans. Use authorized probes to supply measurements. The monitor operation reads the recent window, checks backlog and exhausted jobs and creates operational work. GET /api/health reports only readiness. Use the intervals and thresholds in Q16 and Q19. Checkpoint and integrity operations use the existing signed audit runtime. Retention requires explicit legal and company authorization in addition to the worker gate.

Inspect failures in /admin/settings. A scoped operator can requeue one failed revision. An independent reviewer verifies the completed effect. Confirm uncertain mail with the provider before retrying. Keep failed work and escalation records until resolved.
