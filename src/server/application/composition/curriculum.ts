import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  CurriculumMongoRepository,
  CurriculumMongoUnitOfWork,
} from "@/server/modules/curriculum/infrastructure/persistence/mongodb";
import { ReferenceDataMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/reference-data-mongo-repository";

export async function getCurriculumRuntime() {
  const database = await getDatabase();
  return {
    referenceData: new ReferenceDataMongoRepository(database),
    curricula: new CurriculumMongoRepository(database),
    unitOfWork: new CurriculumMongoUnitOfWork(database),
  } as const;
}
