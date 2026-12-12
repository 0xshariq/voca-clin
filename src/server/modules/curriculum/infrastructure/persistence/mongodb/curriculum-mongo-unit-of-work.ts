import "server-only";

import type { Db } from "mongodb";
import {
  AuditRecordMongoRepository,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { ContentRegistryMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/content-registry-mongo-repository";
import type {
  CurriculumRepositories,
  CurriculumUnitOfWork,
} from "../../../ports/curriculum-unit-of-work";
import { CurriculumMongoRepository } from "./curriculum-mongo-repository";

export class CurriculumMongoUnitOfWork implements CurriculumUnitOfWork {
  constructor(private readonly database: Db) {}

  async transact<T>(
    work: (repositories: CurriculumRepositories) => Promise<T>,
  ): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;

    try {
      await session.withTransaction(
        async () => {
          result = await work({
            curricula: new CurriculumMongoRepository(this.database, session),
            governanceContent: new ContentRegistryMongoRepository(
              this.database,
              session,
            ),
            auditRecords: new AuditRecordMongoRepository(
              this.database,
              new Sha256AuditIntegrityVerifier(),
              session,
            ),
          });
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
