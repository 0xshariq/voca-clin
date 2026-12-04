import "server-only";

import { type Db, ObjectId } from "mongodb";
import type { CohortMembership } from "../../../domain/cohort/cohort-membership";
import type { CohortMembershipRepository } from "../../../ports/cohort-membership-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
import { cohortMembershipsCollectionName } from "./collections";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";

export { cohortMembershipsCollectionName } from "./collections";
export class CohortMembershipMongoRepository
  implements CohortMembershipRepository
{
  constructor(private readonly database: Db) {}
  async add(input: CohortMembership): Promise<void> {
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        const cohort = await this.database
          .collection(organizationCohortsCollectionName)
          .findOne(
            {
              _id: new ObjectId(input.cohortId),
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
        await this.database
          .collection(cohortMembershipsCollectionName)
          .updateOne(
            {
              organizationId: input.organizationId,
              cohortId: input.cohortId,
              userId: input.userId,
            },
            {
              $set: { enrolledAt: input.enrolledAt, removedAt: null },
              $setOnInsert: {
                _id: new ObjectId(input.id),
                organizationId: input.organizationId,
                cohortId: input.cohortId,
                userId: input.userId,
              },
            },
            { upsert: true, session },
          );
      });
    } finally {
      await session.endSession();
    }
  }
  async remove(input: {
    organizationId: string;
    cohortId: string;
    userId: string;
    at: Date;
  }): Promise<boolean> {
    const result = await this.database
      .collection(cohortMembershipsCollectionName)
      .updateOne(
        {
          organizationId: input.organizationId,
          cohortId: input.cohortId,
          userId: input.userId,
          removedAt: null,
        },
        { $set: { removedAt: input.at } },
      );
    return result.modifiedCount === 1;
  }
  async listUsers(input: {
    organizationId: string;
    cohortId: string;
  }): Promise<readonly string[]> {
    const rows = await this.database
      .collection(cohortMembershipsCollectionName)
      .find({
        organizationId: input.organizationId,
        cohortId: input.cohortId,
        removedAt: null,
      })
      .sort({ enrolledAt: 1, _id: 1 })
      .project<{ userId: string }>({ userId: 1, _id: 0 })
      .toArray();
    return rows.map((row) => row.userId);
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
