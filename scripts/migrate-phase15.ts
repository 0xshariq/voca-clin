import { MongoClient } from "mongodb";
import { phase15Migrations } from "@/server/application/composition/phase-15-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";

const name = process.env.PHASE15_TEST_DATABASE;
const uri = process.env.PHASE15_TEST_URI;
if (
  process.env.PHASE15_MIGRATION_ENVIRONMENT !== "test" ||
  !name ||
  !/^vc_test_[a-f0-9]{26}$/.test(name) ||
  !uri ||
  !/^mongodb:\/\/127\.0\.0\.1:[0-9]+$/.test(uri)
) {
  throw new Error(
    "Phase 15 requires an isolated loopback test database and explicit test environment.",
  );
}
async function migrate(uri: string, name: string) {
  const client = new MongoClient(uri);
  try {
    await runMigrations(client.db(name), phase15Migrations);
  } finally {
    await client.close();
  }
}
void migrate(uri, name).catch(() => {
  console.error("Phase 15 migration failed.");
  process.exitCode = 1;
});
