import type { Db } from "mongodb";

export const mongoMigrationCollectionName = "_voca_clin_migrations";

export type MongoMigration = Readonly<{
  version: string;
  description: string;
  up: (database: Db) => Promise<void>;
}>;

export type MongoMigrationRecord = Readonly<{
  version: string;
  description: string;
  appliedAt: Date;
}>;
