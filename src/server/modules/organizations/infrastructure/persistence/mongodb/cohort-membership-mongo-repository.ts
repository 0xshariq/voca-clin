import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import "server-only";

import { type ClientSession, type Db, ObjectId } from "mongodb";
import type { CohortMembership } from "../../../domain/cohort/cohort-membership";
import type { CohortMembershipRepository } from "../../../ports/cohort-membership-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
import { cohortMembershipsCollectionName } from "./collections";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";
import { organizationsCollectionName } from "./organization-mongo-repository";

export { cohortMembershipsCollectionName } from "./collections";
export class CohortMembershipMongoRepository
  implements CohortMembershipRepository
{
  constructor(
    private readonly database: Db,
    private readonly onChange?: (
      session: ClientSession,
      input: {
        organizationId: string;
        cohortId: string;
        userId: string;
        at: Date;
        removed: boolean;
        actorUserId?: string;
      },
    ) => Promise<void>,
  ) {}
  async add(input: CohortMembership & { actorUserId?: string }): Promise<void> {
    if (!ObjectId.isValid(input.cohortId))
      throw new Error("A valid cohort ID is required.");
    const cohortId = new ObjectId(input.cohortId).toHexString();
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        const organizationGuard = await this.database
          .collection(organizationsCollectionName)
          .updateOne(
            { _id: new ObjectId(input.organizationId), status: "active" },
            { $inc: { membershipRevision: 1 } },
            { session },
          );
        if (organizationGuard.matchedCount !== 1)
          throw new Error("Organization is not active.");
        const cohort = await this.database
          .collection(organizationCohortsCollectionName)
          .findOne(
            {
              _id: new ObjectId(cohortId),
              organizationId: input.organizationId,
              status: "active",
            },
            { session },
          );
        const membership = await this.database
          .collection(organizationMembershipsCollectionName)
          .findOne(
            {
              organizationId: input.organizationId,
              userId: input.userId,
              status: "active",
              roles: "learner",
            },
            { session },
          );
        if (!cohort || !membership)
          throw new Error("Cohort and active tenant membership are required.");
        const existing = await this.database
          .collection(cohortMembershipsCollectionName)
          .findOne(
            {
              organizationId: input.organizationId,
              cohortId,
              userId: input.userId,
              removedAt: null,
            },
            { session },
          );
        if (existing) return;
        await requireCapacity(
          this.database,
          session,
          { kind: "institution", id: input.organizationId },
          "cohortLearners",
          cohortMembershipsCollectionName,
          { organizationId: input.organizationId, cohortId, removedAt: null },
        );
        await this.database
          .collection(cohortMembershipsCollectionName)
          .updateOne(
            {
              organizationId: input.organizationId,
              cohortId,
              userId: input.userId,
            },
            {
              $set: { enrolledAt: input.enrolledAt, removedAt: null },
              $setOnInsert: {
                _id: new ObjectId(input.id),
                organizationId: input.organizationId,
                cohortId,
                userId: input.userId,
              },
            },
            { upsert: true, session },
          );
        await this.onChange?.(session, {
          organizationId: input.organizationId,
          cohortId,
          userId: input.userId,
          at: input.enrolledAt,
          actorUserId: input.actorUserId,
          removed: false,
        });
      });
    } finally {
      await session.endSession();
    }
  }
  async remove(input: {
    actorUserId?: string;
    organizationId: string;
    cohortId: string;
    userId: string;
    at: Date;
  }): Promise<boolean> {
    return this.database.client.withSession((session) =>
      session.withTransaction(async () => {
        const cohortId = canonicalCohortId(input.cohortId);
        const result = await this.database
          .collection(cohortMembershipsCollectionName)
          .updateOne(
            {
              organizationId: input.organizationId,
              cohortId,
              userId: input.userId,
              removedAt: null,
            },
            { $set: { removedAt: input.at } },
            { session },
          );
        if (result.modifiedCount)
          await this.onChange?.(session, { ...input, cohortId, removed: true });
        return result.modifiedCount === 1;
      }),
    );
  }
  async listUsers(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<readonly string[]> {
    const rows = await this.database
      .collection(cohortMembershipsCollectionName)
      .find({
        organizationId: input.organizationId,
        cohortId: canonicalCohortId(input.cohortId),
        removedAt: null,
      })
      .sort({ enrolledAt: 1, _id: 1 })
      .project<{ userId: string }>({ userId: 1, _id: 0 })
      .toArray();
    return rows.map((row) => row.userId);
  }
  async listUsersByCohort(input: {
    organizationId: string;
    cohortIds: readonly string[];
  }): Promise<Readonly<Record<string, readonly string[]>>> {
    const cohortIds = input.cohortIds.map((id) => {
      if (!ObjectId.isValid(id))
        throw new Error("A valid cohort ID is required.");
      return new ObjectId(id).toHexString();
    });
    const usersByCohort: Record<string, string[]> = Object.fromEntries(
      cohortIds.map((cohortId) => [cohortId, []]),
    );
    if (!cohortIds.length) return usersByCohort;
    const rows = await this.database
      .collection(cohortMembershipsCollectionName)
      .find({
        organizationId: input.organizationId,
        cohortId: { $in: cohortIds },
        removedAt: null,
      })
      .sort({ enrolledAt: 1, _id: 1 })
      .project<{ cohortId: string; userId: string }>({
        cohortId: 1,
        userId: 1,
        _id: 0,
      })
      .toArray();
    for (const row of rows) usersByCohort[row.cohortId]?.push(row.userId);
    return usersByCohort;
  }
  async countUsersByCohort(input: {
    organizationId: string;
    cohortIds: readonly string[];
  }): Promise<Readonly<Record<string, number>>> {
    const cohortIds = input.cohortIds.map((id) => {
      if (!ObjectId.isValid(id))
        throw new Error("A valid cohort ID is required.");
      return new ObjectId(id).toHexString();
    });
    const counts: Record<string, number> = Object.fromEntries(
      cohortIds.map((cohortId) => [cohortId, 0]),
    );
    if (!cohortIds.length) return counts;
    const rows = await this.database
      .collection(cohortMembershipsCollectionName)
      .aggregate<{ _id: string; count: number }>([
        {
          $match: {
            organizationId: input.organizationId,
            cohortId: { $in: cohortIds },
            removedAt: null,
          },
        },
        { $group: { _id: "$cohortId", count: { $sum: 1 } } },
      ])
      .toArray();
    for (const row of rows) counts[row._id] = row.count;
    return counts;
  }
  async listCohortsForUser(input: {
    organizationId: string;
    userId: string;
  }): Promise<readonly string[]> {
    const rows = await this.database
      .collection(cohortMembershipsCollectionName)
      .find({
        organizationId: input.organizationId,
        userId: input.userId,
        removedAt: null,
      })
      .sort({ enrolledAt: 1 })
      .project<{ cohortId: string }>({ cohortId: 1, _id: 0 })
      .toArray();
    return rows.map((row) => row.cohortId);
  }
}

function canonicalCohortId(cohortId: string): string {
  if (!ObjectId.isValid(cohortId))
    throw new Error("A valid cohort ID is required.");
  return new ObjectId(cohortId).toHexString();
}
