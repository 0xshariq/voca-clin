import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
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
];
