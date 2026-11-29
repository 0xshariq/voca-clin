import "server-only";

import type { Db, MongoClient } from "mongodb";
import {
  type MongoMigration,
  type MongoMigrationRecord,
  mongoMigrationCollectionName,
} from "./migration";

const migrationQueues = new WeakMap<MongoClient, Map<string, Promise<void>>>();

export type MigrationRunResult = Readonly<{
  applied: readonly string[];
  skipped: readonly string[];
}>;

export function runMigrations(
  database: Db,
  migrations: readonly MongoMigration[],
): Promise<MigrationRunResult> {
  let databaseQueues = migrationQueues.get(database.client);
  if (!databaseQueues) {
    databaseQueues = new Map();
    migrationQueues.set(database.client, databaseQueues);
  }

  const databaseName = database.databaseName;
  const previousRun = databaseQueues.get(databaseName) ?? Promise.resolve();
  const currentRun = previousRun.then(() =>
    applyMigrations(database, migrations),
  );

  databaseQueues.set(
    databaseName,
    currentRun.then(
      () => undefined,
      () => undefined,
    ),
  );

  return currentRun;
}

async function applyMigrations(
  database: Db,
  migrations: readonly MongoMigration[],
): Promise<MigrationRunResult> {
  const orderedMigrations = validateAndSortMigrations(migrations);
  if (orderedMigrations.length === 0) {
    return { applied: [], skipped: [] };
  }

  const migrationRecords = database.collection<MongoMigrationRecord>(
    mongoMigrationCollectionName,
  );
  await migrationRecords.createIndex(
    { version: 1 },
    { unique: true, name: "unique_migration_version" },
  );

  const previouslyApplied = new Set(
    (
      await migrationRecords.find({}, { projection: { version: 1 } }).toArray()
    ).map(({ version }) => version),
  );
  const applied: string[] = [];
  const skipped: string[] = [];

  for (const migration of orderedMigrations) {
    if (previouslyApplied.has(migration.version)) {
      skipped.push(migration.version);
      continue;
    }

    await migration.up(database);
    await migrationRecords.insertOne({
      version: migration.version,
      description: migration.description,
      appliedAt: new Date(),
    });
    applied.push(migration.version);
  }

  return { applied, skipped };
}

function validateAndSortMigrations(
  migrations: readonly MongoMigration[],
): MongoMigration[] {
  const versions = new Set<string>();

  for (const migration of migrations) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(migration.version)) {
      throw new Error(
        "MongoDB migration versions must be sortable identifiers.",
      );
    }

    if (versions.has(migration.version)) {
      throw new Error(
        `Duplicate MongoDB migration version: ${migration.version}.`,
      );
    }

    versions.add(migration.version);
  }

  return [...migrations].sort((left, right) =>
    left.version < right.version ? -1 : left.version > right.version ? 1 : 0,
  );
}
