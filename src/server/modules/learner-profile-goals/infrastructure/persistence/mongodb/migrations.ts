import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { consentRecordsCollectionName } from "./consent-mongo-repository";
import { learnerProfilesCollectionName } from "./profile-mongo-repository";

export const learnerProfileGoalsMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-01-learner-profile-goals-001",
    description:
      "Add unique profile ownership and append-only consent history indexes",
    async up(database) {
      await database
        .collection(learnerProfilesCollectionName)
        .createIndex(
          { userId: 1 },
          { unique: true, name: "unique_profile_user" },
        );
      await database.collection(consentRecordsCollectionName).createIndex(
        {
          userId: 1,
          purposeId: 1,
          dataCategoryId: 1,
          recordedAt: -1,
          _id: -1,
        },
        { name: "consent_history_by_user_purpose_category" },
      );
    },
  },
];
