import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import {
  staffGrantsCollection,
  staffMembersCollection,
  staffRestrictionsCollection,
} from "./staff-mongo-repository";

export const platformOperationsMigrations: readonly MongoMigration[] = [
  {
    version: "2026-11-29-platform-operations-001",
    description: "Add unique staff membership and permission lookup indexes",
    async up(database) {
      await database
        .collection(staffMembersCollection)
        .createIndex(
          { userId: 1 },
          { unique: true, name: "unique_staff_internal_user" },
        );
      await database
        .collection(staffGrantsCollection)
        .createIndex(
          { userId: 1, code: 1, scope: 1 },
          { name: "staff_grant_lookup" },
        );
      await database
        .collection(staffRestrictionsCollection)
        .createIndex(
          { userId: 1, code: 1, scope: 1 },
          { name: "staff_restriction_lookup" },
        );
    },
  },
];
