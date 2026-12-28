import { MongoClient } from "mongodb";
import { phase14bMigrations } from "@/server/application/composition/phase-14b-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";

const name = process.env.PHASE14B_TEST_DATABASE;
const uri = process.env.PHASE14B_TEST_URI;
if (
  process.env.PHASE14B_MIGRATION_ENVIRONMENT !== "test" ||
  !name ||
  !/^vc_test_[a-f0-9]{26}$/.test(name) ||
  !uri ||
  !/^mongodb:\/\/127\.0\.0\.1:[0-9]+$/.test(uri)
) {
  throw new Error(
    "Phase 14B requires an isolated loopback test database and explicit test environment.",
  );
}
async function migrate(uri: string, name: string) {
  const client = new MongoClient(uri);
  try {
    await runMigrations(client.db(name), phase14bMigrations);
  } finally {
    await client.close();
  }
}
void migrate(uri, name).catch(() => {
  console.error("Phase 14B migration failed.");
  process.exitCode = 1;
});
