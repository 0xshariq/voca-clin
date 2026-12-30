import type { NoticeSource } from "@/server/infrastructure/persistence/mongodb/notice-delivery";

async function run() {
  const { noticeSources } = await import(
    "@/server/infrastructure/persistence/mongodb/notice-delivery"
  );
  const source = process.argv[2];
  const uri = process.env.PHASE15_TEST_URI;
  const name = process.env.PHASE15_TEST_DATABASE;
  if (
    process.env.PHASE15_MIGRATION_ENVIRONMENT !== "test" ||
    !uri ||
    !/^mongodb:\/\/127\.0\.0\.1:[0-9]+$/.test(uri) ||
    !name ||
    !/^vc_test_[a-f0-9]{26}$/.test(name) ||
    (source !== "assignment" && !Object.hasOwn(noticeSources, source))
  )
    throw new Error(
      "Select a notification source and an isolated test database.",
    );
  process.env.MONGODB_URI = uri;
  process.env.MONGODB_DATABASE = name;
  const { getDatabase } = await import(
    "@/server/infrastructure/persistence/mongodb"
  );
  const { recoverNotices } = await import(
    "@/server/application/notifications/events"
  );
  const db = await getDatabase();
  try {
    const checked = await recoverNotices(source as NoticeSource | "assignment");
    console.info({ checked });
  } finally {
    await db.client.close();
  }
}
void run().catch(() => {
  console.error("Notification recovery failed.");
  process.exitCode = 1;
});
