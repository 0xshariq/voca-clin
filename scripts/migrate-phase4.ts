import { existsSync } from "node:fs";
import type { Db } from "mongodb";
import { phase4Migrations } from "@/server/application/composition/phase-4-migrations";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";

for (const envFile of [".env.development.local", ".env.local", ".env"]) {
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
    break;
  }
}

let database: Db | undefined;
try {
  database = await getDatabase();
  const result = await runMigrations(database, phase4Migrations);
  console.info(
    `Phase 4 migrations applied: ${result.applied.length}; already current: ${result.skipped.length}.`,
  );
} catch {
  console.error(
    "Phase 4 database migration failed. Details were withheld from logs.",
  );
  process.exitCode = 1;
} finally {
  await database?.client.close().catch(() => undefined);
}
