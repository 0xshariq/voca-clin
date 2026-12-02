import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { curriculumMigrations } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/migrations";
import { learnerProfileGoalsMigrations } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/migrations";

export const phase5Migrations: readonly MongoMigration[] = [
  ...curriculumMigrations,
  ...learnerProfileGoalsMigrations,
];
