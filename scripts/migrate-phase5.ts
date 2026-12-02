import { existsSync } from "node:fs";
import type { Db } from "mongodb";
import { phase5Migrations } from "@/server/application/composition/phase-5-migrations";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";

const migrationEnvironment = process.env.PHASE5_MIGRATION_ENVIRONMENT;
const allowedEnvironments = ["development", "test", "production"] as const;
type MigrationEnvironment = (typeof allowedEnvironments)[number];

async function main(environment: MigrationEnvironment) {
  for (const envFile of [`.env.${environment}.local`, ".env.local", ".env"]) {
    if (existsSync(envFile)) {
      process.loadEnvFile(envFile);
    }
  }

  let database: Db | undefined;
  try {
    database = await getDatabase();
    const result = await runMigrations(database, phase5Migrations);
    console.info(
      `Phase 5 migrations for ${environment} database ${database.databaseName}: applied ${result.applied.length}; already current ${result.skipped.length}.`,
    );
  } catch {
    console.error(
      "Phase 5 database migration failed. Details were withheld from logs.",
    );
    process.exitCode = 1;
  } finally {
    await database?.client.close().catch(() => undefined);
  }
}

if (
  !migrationEnvironment ||
  !allowedEnvironments.includes(migrationEnvironment as MigrationEnvironment)
) {
  console.error(
    "Set PHASE5_MIGRATION_ENVIRONMENT to development, test, or production before running migrations.",
  );
  process.exitCode = 1;
} else {
  void main(migrationEnvironment as MigrationEnvironment).catch(() => {
    console.error("Phase 5 database migration could not be started.");
    process.exitCode = 1;
  });
}
