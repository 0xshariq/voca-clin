import "server-only";

import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { learningGoalMigrations } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/learning-goal-migrations";
import { learnerProfileGoalsMigrations } from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/migrations";
import { progressCompetencyMigrations } from "@/server/modules/progress-competencies/infrastructure/persistence/mongodb/migrations";
import { phase8Migrations } from "./phase-8-migrations";

export const phase9Migrations: readonly MongoMigration[] = [
  ...learnerProfileGoalsMigrations,
  ...phase8Migrations,
  ...learningGoalMigrations,
  ...progressCompetencyMigrations,
];
