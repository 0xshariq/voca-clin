import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { commercialMigrations } from "@/server/modules/commercial/infrastructure/persistence/mongodb/migrations";
import { organizationMigrations } from "@/server/modules/organizations/infrastructure/persistence/mongodb/migrations";

export const phase6Migrations: readonly MongoMigration[] = [
  ...organizationMigrations,
  ...commercialMigrations,
];
