import "server-only";

import type { ClientSession, Db } from "mongodb";
import {
  AuditRecordMongoRepository,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { CurriculumMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/curriculum-mongo-repository";
import type {
  GovernanceRepositories,
  GovernanceUnitOfWork,
} from "../../../ports/governance-unit-of-work";
import { ContentPermissionMongoRepository } from "./content-permission-mongo-repository";
import { ContentRegistryMongoRepository } from "./content-registry-mongo-repository";
import { ContentReviewMongoRepository } from "./content-review-mongo-repository";
import { PublicationDecisionMongoRepository } from "./publication-decision-mongo-repository";

export class GovernanceMongoUnitOfWork implements GovernanceUnitOfWork {
  constructor(
    private readonly database: Db,
    private readonly reviewerAuthority?: (
      session: ClientSession,
    ) => GovernanceRepositories["reviewerAuthority"],
  ) {}

  repositories(session: ClientSession): GovernanceRepositories {
    return {
      reviewerAuthority: this.reviewerAuthority?.(session),
      content: new ContentRegistryMongoRepository(this.database, session),
      reviews: new ContentReviewMongoRepository(this.database, session),
      rights: new ContentPermissionMongoRepository(this.database, session),
      publications: new PublicationDecisionMongoRepository(
        this.database,
        session,
      ),
      curricula: new CurriculumMongoRepository(this.database, session),
      auditRecords: new AuditRecordMongoRepository(
        this.database,
        new Sha256AuditIntegrityVerifier(),
        session,
      ),
    };
  }

  async transact<T>(
    work: (repositories: GovernanceRepositories) => Promise<T>,
  ): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;

    try {
      await session.withTransaction(
        async () => {
          result = await work(this.repositories(session));
        },
        {
          readConcern: { level: "snapshot" },
          writeConcern: { w: "majority" },
          readPreference: "primary",
        },
      );
      return result;
    } finally {
      await session.endSession();
    }
  }
}
