import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import { curriculumMigrations } from "@/server/modules/curriculum";
import { governanceMigrations } from "@/server/modules/governance";

export const phase7Migrations: readonly MongoMigration[] = [
  ...auditOversightMigrations,
  ...curriculumMigrations,
  ...governanceMigrations,
];
