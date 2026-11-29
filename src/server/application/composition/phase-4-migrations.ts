import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { auditOversightMigrations } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/migrations";
import { identityAccessMigrations } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/migrations";
import { platformOperationsMigrations } from "@/server/modules/platform-operations/infrastructure/persistence/mongodb/migrations";

export const phase4Migrations: readonly MongoMigration[] = [
  ...identityAccessMigrations,
  ...platformOperationsMigrations,
  ...auditOversightMigrations,
];
