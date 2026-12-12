import "server-only";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  ContentPermissionMongoRepository,
  ContentRegistryMongoRepository,
  ContentReviewMongoRepository,
  GovernanceMongoUnitOfWork,
  PublicationDecisionMongoRepository,
} from "@/server/modules/governance/infrastructure/persistence/mongodb";

export async function getGovernanceRuntime() {
  const database = await getDatabase();
  return {
    content: new ContentRegistryMongoRepository(database),
    reviews: new ContentReviewMongoRepository(database),
    rights: new ContentPermissionMongoRepository(database),
    publications: new PublicationDecisionMongoRepository(database),
    unitOfWork: new GovernanceMongoUnitOfWork(database),
  } as const;
}
