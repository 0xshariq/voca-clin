import { type ClientSession, type Db, ObjectId } from "mongodb";
import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { cohortMembershipsCollectionName } from "@/server/modules/organizations/infrastructure/persistence/mongodb/collections";
import { queueParticipation } from "@/server/modules/organizations/infrastructure/persistence/mongodb/participation-recovery";
import { createWorkItem } from "@/server/modules/platform-operations/domain/operations/operational-records";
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
    await this.transact(async ({ identities, subjectStates }, session) => {
      await subjectStates.markDeleted(provider, subjectId, at);
      const identity = await identities.findByProviderSubject(
        provider,
        subjectId,
      );
      if (!identity) return;

      await this.closeAccount(identity.userId, at, session);
    });
  }

  async closeAccount(userId: string, at: Date, session: ClientSession) {
    const users = new UserMongoRepository(this.database, session);
    const user = await users.findById(userId);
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
    await this.database
      .collection("entitlement_grants")
      .updateMany(
        { subjectUserId: user.id, revokedAt: null },
        { $set: { revokedAt: statusUpdatedAt } },
        { session },
      );
    await this.database.collection("examination_eligibility").updateMany(
      { learner: user.id, revokedAt: null },
      {
        $set: {
          revokedAt: statusUpdatedAt,
          reason: "Identity deactivated.",
        },
      },
      { session },
    );
    const memberships = this.database.collection("organization_memberships");
    const active = await memberships
      .find(
        { userId, status: "active" },
        { session, projection: { organizationId: 1 } },
      )
      .toArray();
    for (const row of active) {
      await this.database
        .collection("organizations")
        .updateOne(
          { _id: new ObjectId(row.organizationId) },
          { $inc: { membershipRevision: 1 } },
          { session },
        );
      await queueParticipation(this.database, session, {
        organizationId: row.organizationId,
        userId,
        actorId: "system:identity",
        at: statusUpdatedAt,
      });
    }
    await memberships.updateMany(
      { userId, status: "active" },
      {
        $set: {
          status: "removed",
          updatedAt: statusUpdatedAt,
          removedAt: statusUpdatedAt,
        },
      },
      { session },
    );
    await this.database
      .collection(cohortMembershipsCollectionName)
      .deleteMany({ userId }, { session });
    await this.database.collection("learning_enrolments").updateMany(
      { learnerUserId: userId, status: "active" },
      {
        $set: {
          status: "withdrawn",
          withdrawnAt: statusUpdatedAt,
          updatedAt: statusUpdatedAt,
          withdrawnByUserId: userId,
        },
        $inc: { revision: 1 },
      },
      { session },
    );
    await this.database.collection("vc_privacy_requests").updateMany(
      { userId, status: "ready" },
      {
        $set: { status: "declined", response: "Account closed." },
        $inc: { revision: 1 },
      },
      { session },
    );
    await this.database
      .collection<{ _id: string; state: string; createdAt: Date }>(
        "vc_closure_reconciliation",
      )
      .updateOne(
        { _id: userId },
        { $setOnInsert: { state: "pending", createdAt: statusUpdatedAt } },
        { session, upsert: true },
      );
    const item = createWorkItem({
      id: `closure:${user.id}`,
      title: "Reconcile closed account and retained records",
      queue: "governance",
      priority: "P1",
      createdByUserId: "system:identity",
      createdAt: statusUpdatedAt,
      sourceEventKey: `closure:${user.id}`,
    });
    await this.database
      .collection<{ _id: string }>(noticeSources.queue)
      .updateOne(
        { _id: item.id },
        { $setOnInsert: { ...item, notice: pendingNotice(item.revision) } },
        { session, upsert: true },
      );
  }

  async transact<T>(
    work: (
      repositories: IdentityRepositories,
      session: ClientSession,
    ) => Promise<T>,
  ): Promise<T> {
    const session = this.database.client.startSession();
    let result!: T;

    try {
      await session.withTransaction(
        async () => {
          result = await work(
            {
              users: new UserMongoRepository(this.database, session),
              identities: new AuthIdentityMongoRepository(
                this.database,
                session,
              ),
              subjectStates: new IdentitySubjectStateMongoRepository(
                this.database,
                session,
              ),
            },
            session,
          );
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
