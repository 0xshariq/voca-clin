import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { ReferenceDataMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository";

export async function getCurriculumRuntime() {
  const database = await getDatabase();
  return {
    referenceData: new ReferenceDataMongoRepository(database),
  } as const;
}
