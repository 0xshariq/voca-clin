import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { entitlementGrantsCollectionName } from "./entitlement-grant-mongo-repository";

export const commercialMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-03-commercial-entitlements-001",
    description: "Add user-scoped entitlement grant lookup indexes",
    async up(database) {
      await database
        .collection(entitlementGrantsCollectionName)
        .createIndex(
          { _id: 1, subjectUserId: 1 },
          { name: "entitlement_grant_owner" },
        );
      await database
        .collection(entitlementGrantsCollectionName)
        .createIndex(
          { subjectUserId: 1, revokedAt: 1, startsAt: 1, endsAt: 1 },
          { name: "current_entitlement_grants_by_user" },
        );
    },
  },
];
