import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import { OrganizationCapacityError } from "../../../domain/invitation/organization-invitation";
import {
  createOrganizationMembership,
  LastOrganizationOwnerError,
  type OrganizationMembership,
} from "../../../domain/membership/membership";
import type { OrganizationRole } from "../../../domain/membership/organization-role";
import { cohortMembershipsCollectionName } from "./collections";
import { organizationsCollectionName } from "./organization-mongo-repository";
import { enqueueParticipation } from "./participation-recovery";

export const organizationMembershipsCollectionName = "organization_memberships";

type MembershipDocument = Document & {
  _id: ObjectId;
  organizationId: string;
  userId: string;
  roles: OrganizationRole[];
  status: OrganizationMembership["status"];
  joinedAt: Date;
  removedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export class MembershipMongoRepository {
  private readonly collection: Collection<MembershipDocument>;

  constructor(private readonly database: Db) {
    this.collection = database.collection<MembershipDocument>(
      organizationMembershipsCollectionName,
    );
  }

  async create(input: OrganizationMembership): Promise<OrganizationMembership> {
    const document: MembershipDocument = {
      _id: new ObjectId(input.id),
      organizationId: input.organizationId,
      userId: input.userId,
      roles: [...input.roles],
      status: input.status,
      joinedAt: input.joinedAt,
      removedAt: input.removedAt,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    };
    await this.collection.insertOne(document);
    return toMembership(document);
  }

  async findActiveInOrganization(
    input: Readonly<{ organizationId: string; userId: string }>,
  ): Promise<OrganizationMembership | null> {
    const document = await this.collection.findOne({
      organizationId: input.organizationId,
      userId: input.userId,
      status: "active",
    });
    return document ? toMembership(document) : null;
  }

  async listForUser(
    input: Readonly<{ userId: string }>,
  ): Promise<readonly OrganizationMembership[]> {
    const documents = await this.collection
      .find({ userId: input.userId, status: "active" })
      .sort({ joinedAt: 1, _id: 1 })
      .toArray();
    return documents.map(toMembership);
  }

  async listForOrganization(
    input: Readonly<{ organizationId: string }>,
  ): Promise<readonly OrganizationMembership[]> {
    const documents = await this.collection
      .find({ organizationId: input.organizationId, status: "active" })
      .sort({ joinedAt: 1, _id: 1 })
      .toArray();
    return documents.map(toMembership);
  }

  async countAcceptedInOrganization(
    input: Readonly<{ organizationId: string }>,
  ): Promise<number> {
    return this.collection.countDocuments({
      organizationId: input.organizationId,
      status: "active",
    });
  }

  async changeRoles(input: {
    organizationId: string;
    userId: string;
    actorUserId?: string;
    nextRoles: readonly OrganizationRole[];
    at: Date;
  }): Promise<OrganizationMembership | null> {
    const session = this.database.client.startSession();
    try {
      let updated: MembershipDocument | null = null;
      await session.withTransaction(async () => {
        const guard = await this.database
          .collection(organizationsCollectionName)
          .updateOne(
            { _id: new ObjectId(input.organizationId), status: "active" },
            { $inc: { membershipRevision: 1 } },
            { session },
          );
        if (guard.matchedCount !== 1) return;
        const target = await this.collection.findOne(
          {
            organizationId: input.organizationId,
            userId: input.userId,
            status: "active",
          },
          { session },
        );
        if (!target) return;
        const losesOwner =
          target.roles.includes("owner") && !input.nextRoles.includes("owner");
        if (losesOwner) {
          const owners = await this.collection.countDocuments(
            {
              organizationId: input.organizationId,
              status: "active",
              roles: "owner",
            },
            { session },
          );
          if (owners <= 1) throw new LastOrganizationOwnerError();
        }
        const learner = input.nextRoles.includes("learner");
        if (learner !== target.roles.includes("learner")) {
          const count = await this.collection.countDocuments(
            {
              organizationId: input.organizationId,
              status: "active",
              roles: learner ? "learner" : { $ne: "learner" },
            },
            { session },
          );
          const policy = await this.database
            .collection(organizationsCollectionName)
            .findOne(
              { _id: new ObjectId(input.organizationId) },
              { session, projection: { maximumLearners: 1, maximumStaff: 1 } },
            );
          if (
            count >=
            (learner
              ? (policy?.maximumLearners ?? 50)
              : (policy?.maximumStaff ?? 10))
          )
            throw new OrganizationCapacityError();
        }
        const result = await this.collection.findOneAndUpdate(
          { _id: target._id, status: "active" },
          {
            $set: {
              roles: [...input.nextRoles],
              updatedAt: input.at,
            },
          },
          { session, returnDocument: "after" },
        );
        updated = result ? result : null;
        if (result && input.actorUserId)
          await enqueueParticipation(this.database, session, {
            ...input,
            actorId: input.actorUserId,
            action: "organization.member.roles_changed",
            resourceId: target._id.toHexString(),
            learner: input.nextRoles.includes("learner"),
          });
      });
      return updated ? toMembership(updated) : null;
    } finally {
      await session.endSession();
    }
  }

  async removeFromOrganization(
    input: Readonly<{
      organizationId: string;
      userId: string;
      actorUserId?: string;
      at: Date;
    }>,
  ): Promise<boolean> {
    const session = this.database.client.startSession();
    try {
      let removed = false;
      await session.withTransaction(async () => {
        const organizations = this.database.collection(
          organizationsCollectionName,
        );
        const guard = await organizations.updateOne(
          { _id: new ObjectId(input.organizationId), status: "active" },
          { $inc: { membershipRevision: 1 } },
          { session },
        );
        if (guard.matchedCount !== 1) return;
        const target = await this.collection.findOne(
          {
            organizationId: input.organizationId,
            userId: input.userId,
            status: "active",
          },
          { session },
        );
        if (!target) return;
        if (target.roles.includes("owner")) {
          const owners = await this.collection.countDocuments(
            {
              organizationId: input.organizationId,
              status: "active",
              roles: "owner",
            },
            { session },
          );
          if (owners <= 1) throw new LastOrganizationOwnerError();
        }
        const result = await this.collection.updateOne(
          {
            _id: target._id,
            organizationId: input.organizationId,
            status: "active",
          },
          {
            $set: {
              status: "removed",
              removedAt: input.at,
              updatedAt: input.at,
            },
          },
          { session },
        );
        removed = result.modifiedCount === 1;
        if (removed) {
          if (input.actorUserId)
            await enqueueParticipation(this.database, session, {
              ...input,
              actorId: input.actorUserId,
              action: "organization.member.removed",
              resourceId: target._id.toHexString(),
              learner: false,
            });
          await this.database
            .collection(cohortMembershipsCollectionName)
            .updateMany(
              {
                organizationId: input.organizationId,
                userId: input.userId,
                removedAt: null,
              },
              { $set: { removedAt: input.at } },
              { session },
            );
        }
      });
      return removed;
    } finally {
      await session.endSession();
    }
  }
}

function toMembership(document: MembershipDocument): OrganizationMembership {
  const membership = createOrganizationMembership({
    id: document._id.toHexString(),
    organizationId: document.organizationId,
    userId: document.userId,
    roles: document.roles,
    joinedAt: document.joinedAt,
  });
  return Object.freeze({
    ...membership,
    status: document.status,
    removedAt: document.removedAt,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}
