import { existsSync } from "node:fs";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { examinationDeadlines } from "@/worker/handlers/examination-deadlines";

async function main() {
  for (const path of [".env.local", ".env"])
    if (existsSync(path)) process.loadEnvFile(path);
  const db = await getDatabase();
  try {
    const result = await examinationDeadlines();
    console.info({
      checked: result.checked,
      failed: result.failed.length,
      parked: result.parked.length,
    });
    if (result.failed.length) process.exitCode = 1;
  } finally {
    await db.client.close();
  }
}
void main().catch(() => {
  console.error("Deadline processing failed.");
  process.exitCode = 1;
});
