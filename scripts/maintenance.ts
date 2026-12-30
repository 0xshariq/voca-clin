import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { maintenanceJobs, runMaintenance } from "@/worker/handlers/maintenance";

async function main() {
  const uri = process.env.PHASE15_TEST_URI;
  const name = process.env.PHASE15_TEST_DATABASE;
  const job = maintenanceJobs.find((value) => value === process.argv[2]);
  if (
    !job ||
    process.env.PHASE15_MIGRATION_ENVIRONMENT !== "test" ||
    !uri ||
    !/^mongodb:\/\/127\.0\.0\.1:[0-9]+$/.test(uri) ||
    !name ||
    !/^vc_test_[a-f0-9]{26}$/.test(name)
  )
    throw new Error("Use a disposable loopback test database.");
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DATABASE = name;
  process.env.EMAIL_DELIVERY_ENABLED = "false";
  const db = await getDatabase();
  try {
    console.info({ job, ran: await runMaintenance(db, job) });
  } finally {
    await db.client.close();
  }
}
void main().catch(() => {
  console.error("Local maintenance failed.");
  process.exitCode = 1;
});
