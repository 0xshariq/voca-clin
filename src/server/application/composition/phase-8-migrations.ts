import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { learningMigrations } from "@/server/modules/learning/infrastructure/persistence/mongodb/migrations";
import { phase6Migrations } from "./phase-6-migrations";
import { phase7Migrations } from "./phase-7-migrations";

export const phase8Migrations: readonly MongoMigration[] = [
  ...phase6Migrations,
  ...phase7Migrations,
  ...learningMigrations,
];
