import { ReviewerQualificationMongoRepository } from "../../modules/governance/infrastructure/persistence/mongodb/reviewer-qualification-mongo-repository";
import {
  resolveStaffCapabilities,
  StaffMongoRepository,
  StaticStaffPermissionCatalog,
} from "../../modules/platform-operations";
import "server-only";
import type { Db } from "mongodb";

import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  ContentPermissionMongoRepository,
  ContentRegistryMongoRepository,
  ContentReviewMongoRepository,
  GovernanceMongoUnitOfWork,
  PublicationDecisionMongoRepository,
} from "@/server/modules/governance/infrastructure/persistence/mongodb";

export async function getGovernanceRuntime(db?: Db) {
  const database = db ?? (await getDatabase());
  return {
    content: new ContentRegistryMongoRepository(database),
    reviews: new ContentReviewMongoRepository(database),
    rights: new ContentPermissionMongoRepository(database),
    publications: new PublicationDecisionMongoRepository(database),
    unitOfWork: new GovernanceMongoUnitOfWork(database, (session) => {
      const staff = new StaffMongoRepository(database, session);
      const records = new ReviewerQualificationMongoRepository(
        database,
        session,
      );
      return {
        verify: async (userId, domain, at) => {
          const resolved = await resolveStaffCapabilities(userId, {
            staff,
            catalog: new StaticStaffPermissionCatalog(),
            at,
          });
          if (
            !resolved.staff?.roles.includes("content_academic_administrator") ||
            !resolved.capabilityCodes.includes("content.governance")
          )
            throw new Error("Reviewer authority unavailable.");
          return records.verify(resolved.staff.id, domain, at);
        },
      };
    }),
  } as const;
}
