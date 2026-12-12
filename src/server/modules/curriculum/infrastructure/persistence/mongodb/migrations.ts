import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { curriculaCollectionName } from "./curriculum-mongo-repository";
import { referenceDataCollectionName } from "./reference-data-mongo-repository";

export const curriculumMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-01-curriculum-reference-data-001",
    description: "Add canonical reference-data lookup indexes",
    async up(database) {
      const collection = database.collection(referenceDataCollectionName);
      await collection.createIndex(
        { id: 1 },
        { unique: true, name: "unique_reference_data_id" },
      );
      await collection.createIndex(
        { category: 1, status: 1, sortOrder: 1, id: 1 },
        { name: "active_reference_data_by_category" },
      );
    },
  },
  {
    version: "2026-12-08-curriculum-hierarchy-001",
    description: "Add versioned curriculum and availability indexes",
    async up(database) {
      const collection = database.collection(curriculaCollectionName);
      await collection.createIndex(
        { id: 1, version: 1 },
        { unique: true, name: "unique_curriculum_version" },
      );
      await collection.createIndex(
        { status: 1, name: 1, id: 1, version: -1 },
        { name: "published_curricula_by_name" },
      );
      await collection.createIndex(
        {
          status: 1,
          "referenceIds.language": 1,
          "referenceIds.profession": 1,
          "referenceIds.specialty": 1,
          "referenceIds.cefr-level": 1,
        },
        { name: "published_curricula_by_references" },
      );
    },
  },
];
