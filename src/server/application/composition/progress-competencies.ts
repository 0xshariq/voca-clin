import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  CompetencyMongoRepository,
  EvidenceMappingMongoRepository,
  ProgressEvidenceMongoRepository,
} from "@/server/modules/progress-competencies";
import { getLearningDeliveryRuntime } from "./learning-delivery";

export async function getProgressCompetenciesRuntime() {
  const [database, learning] = await Promise.all([
    getDatabase(),
    getLearningDeliveryRuntime(),
  ]);
  return {
    competencies: new CompetencyMongoRepository(database),
    mappings: new EvidenceMappingMongoRepository(database),
    evidence: new ProgressEvidenceMongoRepository(database),
    sources: {
      listEvidenceSources: (input: {
        learnerUserId: string;
        afterSourceId: string | null;
        limit: number;
      }) => learning.listEvidenceSources(input),
    },
  } as const;
}
