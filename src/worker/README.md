
## Release 1 local maintenance

Use pnpm worker:maintenance with one operation from deadlines, learning, credentials, assignments, grants, notices, reviews or retention. Set PHASE15_MIGRATION_ENVIRONMENT=test, PHASE15_TEST_URI to a loopback MongoDB replica set and PHASE15_TEST_DATABASE to a disposable vc_test_ name with 26 lowercase hexadecimal characters. Run the local migrations first. Email delivery is disabled in this command.

The worker claims one operation with a five-minute lease. A failed operation backs off and parks after five failures. Inspect vc_local_jobs for the outcome. Repeat bounded calls for additional pages. The reviews operation creates quarterly staff review, overdue emergency review and profile hold review tasks. Retention only removes expired notifications from disposable databases. The existing audit checkpoint and verification services require their own signing and anchor configuration. No production schedule is registered.
