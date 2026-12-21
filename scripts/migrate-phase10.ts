import { existsSync } from "node:fs";
import type { Db } from "mongodb";
import { phase10Migrations } from "@/server/application/composition/phase-10-migrations";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";

const migrationEnvironment = process.env.PHASE10_MIGRATION_ENVIRONMENT;
const allowedEnvironments = ["development", "test", "production"] as const;
type MigrationEnvironment = (typeof allowedEnvironments)[number];

async function main(environment: MigrationEnvironment) {
  for (const envFile of [`.env.${environment}.local`, ".env.local", ".env"]) {
    if (existsSync(envFile)) process.loadEnvFile(envFile);
  }

  let database: Db | undefined;
  try {
    database = await getDatabase();
    const result = await runMigrations(database, phase10Migrations);
    console.info(
      `Phase 10 migrations for ${environment} database ${database.databaseName}: applied ${result.applied.length}; already current ${result.skipped.length}.`,
    );
  } catch (error) {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "number"
        ? error.code
        : undefined;
    console.error("Phase 10 database migration failed.", {
      operation: "run-migrations",
      ...(code === undefined ? {} : { code }),
    });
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
    "Set PHASE10_MIGRATION_ENVIRONMENT to development, test, or production before running migrations.",
  );
  process.exitCode = 1;
} else {
  void main(migrationEnvironment as MigrationEnvironment).catch(() => {
    console.error("Phase 10 database migration could not be started.");
    process.exitCode = 1;
  });
}
