import type { Db } from "mongodb";
import type { AuthenticationProviderId } from "../../../domain/auth-identity/auth-identity";
import { IdentityInvariantError } from "../../../domain/errors/identity-error";
import {
  canTransitionUserStatus,
  getStatusUpdateTimestamp,
} from "../../../domain/user/user-status";
import type {
  IdentityRepositories,
  IdentityUnitOfWork,
} from "../../../ports/identity-unit-of-work";
import { AuthIdentityMongoRepository } from "./auth-identity-mongo-repository";
import { IdentitySubjectStateMongoRepository } from "./identity-subject-state-mongo-repository";
import { UserMongoRepository } from "./user-mongo-repository";

export class IdentityMongoUnitOfWork implements IdentityUnitOfWork {
  constructor(private readonly database: Db) {}

  async findIdentity(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<string | null> {
    const identity = await new AuthIdentityMongoRepository(
      this.database,
    ).findByProviderSubject(provider, subjectId);
    return identity?.userId ?? null;
  }

  findUser(userId: string) {
    return new UserMongoRepository(this.database).findById(userId);
  }

  isIdentityDeleted(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<boolean> {
    return new IdentitySubjectStateMongoRepository(this.database).isDeleted(
      provider,
      subjectId,
    );
  }

  async deactivateByIdentity(
    provider: AuthenticationProviderId,
    subjectId: string,
    at: Date,
  ): Promise<void> {
    await this.transact(async ({ identities, users, subjectStates }) => {
      await subjectStates.markDeleted(provider, subjectId, at);
      const identity = await identities.findByProviderSubject(
        provider,
        subjectId,
      );
      if (!identity) return;

      const user = await users.findById(identity.userId);
      if (!user) {
        throw new IdentityInvariantError(
          "An authentication identity references a missing internal user.",
        );
      }
      if (user.status === "deactivated") return;
      if (!canTransitionUserStatus(user.status, "deactivated")) {
        throw new IdentityInvariantError(
          "The internal user cannot be deactivated from its current status.",
        );
      }
      const statusUpdatedAt = getStatusUpdateTimestamp(
        at,
        user.createdAt,
        user.updatedAt,
      );
      await users.updateStatus(user.id, "deactivated", statusUpdatedAt);
    });
  }

  async transact<T>(
    work: (repositories: IdentityRepositories) => Promise<T>,
  ): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;

    try {
      await session.withTransaction(
        async () => {
          result = await work({
            users: new UserMongoRepository(this.database, session),
            identities: new AuthIdentityMongoRepository(this.database, session),
            subjectStates: new IdentitySubjectStateMongoRepository(
              this.database,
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
