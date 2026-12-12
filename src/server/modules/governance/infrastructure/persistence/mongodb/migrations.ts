import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { contentPermissionsCollectionName } from "./content-permission-mongo-repository";
import { contentRegistryCollectionName } from "./content-registry-mongo-repository";
import { contentReviewsCollectionName } from "./content-review-mongo-repository";
import { publicationDecisionsCollectionName } from "./publication-decision-mongo-repository";

export const governanceMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-08-governance-content-001",
    description:
      "Add content registry, rights, review, and publication indexes",
    async up(database) {
      await database
        .collection(contentRegistryCollectionName)
        .createIndex(
          { createdByUserId: 1, status: 1, createdAt: -1 },
          { name: "content_registry_by_creator_status" },
        );
      await database.collection(contentPermissionsCollectionName).createIndex(
        {
          contentId: 1,
          "version.module": 1,
          "version.contentId": 1,
          "version.versionId": 1,
          status: 1,
          recordedAt: -1,
        },
        { name: "content_permissions_by_content_status" },
      );
      await database.collection(contentReviewsCollectionName).createIndex(
        {
          contentId: 1,
          "version.module": 1,
          "version.contentId": 1,
          "version.versionId": 1,
          startedAt: -1,
          _id: -1,
        },
        { name: "content_reviews_by_version" },
      );
      await database
        .collection(publicationDecisionsCollectionName)
        .createIndex(
          { contentId: 1, decidedAt: 1, _id: 1 },
          { name: "publication_history_by_content" },
        );
    },
  },
];
