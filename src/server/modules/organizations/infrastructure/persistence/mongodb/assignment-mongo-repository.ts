import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type { OrganizationAssignment } from "../../../domain/assignment/organization-assignment";
import { createOrganizationAssignment } from "../../../domain/assignment/organization-assignment";
import type { AssignmentRepository } from "../../../ports/assignment-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";

export const organizationAssignmentsCollectionName = "organization_assignments";
type AssignmentDocument = Document & {
  _id: ObjectId;
  organizationId: string;
  resource: OrganizationAssignment["resource"];
  cohortIds: string[];
  learnerUserIds: string[];
  createdByUserId: string;
  status: OrganizationAssignment["status"];
  createdAt: Date;
  updatedAt: Date;
};
export class AssignmentMongoRepository implements AssignmentRepository {
  private readonly collection: Collection<AssignmentDocument>;
  constructor(private readonly database: Db) {
    this.collection = database.collection(
      organizationAssignmentsCollectionName,
    );
  }
  async create(assignment: OrganizationAssignment): Promise<void> {
    if (!assignment.cohortIds.length && !assignment.learnerUserIds.length)
      throw new Error("An assignment must target at least one recipient.");
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        if (assignment.cohortIds.length) {
          const count = await this.database
            .collection(organizationCohortsCollectionName)
            .countDocuments(
              {
                _id: {
                  $in: assignment.cohortIds.map((id) => new ObjectId(id)),
                },
                organizationId: assignment.organizationId,
                status: "active",
              },
              { session },
            );
          if (count !== assignment.cohortIds.length)
            throw new Error(
              "Assignments may only reference active cohorts in this organization.",
            );
        }
        if (assignment.learnerUserIds.length) {
          const count = await this.database
            .collection(organizationMembershipsCollectionName)
            .countDocuments(
              {
                organizationId: assignment.organizationId,
                userId: { $in: [...assignment.learnerUserIds] },
                status: "active",
                roles: "learner",
              },
              { session },
            );
          if (count !== assignment.learnerUserIds.length)
            throw new Error(
              "Assignments may only target active learner memberships in this organization.",
            );
        }
        await this.collection.insertOne(toDocument(assignment), { session });
      });
    } finally {
      await session.endSession();
    }
  }
  async findByIdForTenant(input: {
    organizationId: string;
    assignmentId: string;
  }): Promise<OrganizationAssignment | null> {
    if (!ObjectId.isValid(input.assignmentId)) return null;
    const doc = await this.collection.findOne({
      _id: new ObjectId(input.assignmentId),
      organizationId: input.organizationId,
    });
    return doc ? toAssignment(doc) : null;
  }
  async listForTenant(input: {
    organizationId: string;
  }): Promise<readonly OrganizationAssignment[]> {
    return (
      await this.collection
        .find({ organizationId: input.organizationId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray()
    ).map(toAssignment);
  }
  async updateForTenant(input: {
    organizationId: string;
    assignmentId: string;
    cohortIds: readonly string[];
    learnerUserIds: readonly string[];
    at: Date;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.assignmentId)) return false;
    const existing = await this.findByIdForTenant({
      organizationId: input.organizationId,
      assignmentId: input.assignmentId,
    });
    if (!existing || existing.status !== "active") return false;
    if (!input.cohortIds.length && !input.learnerUserIds.length)
      throw new Error("An assignment must target at least one recipient.");
    const replacement = createOrganizationAssignment({
      ...existing,
      cohortIds: input.cohortIds,
      learnerUserIds: input.learnerUserIds,
      at: input.at,
    });
    const session = this.database.client.startSession();
    try {
      let modified = false;
      await session.withTransaction(async () => {
        if (replacement.cohortIds.length) {
          const count = await this.database
            .collection(organizationCohortsCollectionName)
            .countDocuments(
              {
                _id: {
                  $in: replacement.cohortIds.map((id) => new ObjectId(id)),
                },
                organizationId: input.organizationId,
                status: "active",
              },
              { session },
            );
          if (count !== replacement.cohortIds.length)
            throw new Error(
              "Assignment cohorts must belong to the organization.",
            );
        }
        if (replacement.learnerUserIds.length) {
          const count = await this.database
            .collection(organizationMembershipsCollectionName)
            .countDocuments(
              {
                organizationId: input.organizationId,
                userId: { $in: [...replacement.learnerUserIds] },
                status: "active",
                roles: "learner",
              },
              { session },
            );
          if (count !== replacement.learnerUserIds.length)
            throw new Error(
              "Assignment learners must be active members of the organization.",
            );
        }
        const result = await this.collection.updateOne(
          {
            _id: new ObjectId(input.assignmentId),
            organizationId: input.organizationId,
            status: "active",
          },
          {
            $set: {
              cohortIds: [...replacement.cohortIds],
              learnerUserIds: [...replacement.learnerUserIds],
              updatedAt: input.at,
            },
          },
          { session },
        );
        modified = result.modifiedCount === 1;
      });
      return modified;
    } finally {
      await session.endSession();
    }
  }
  async cancelForTenant(input: {
    organizationId: string;
    assignmentId: string;
    at: Date;
  }): Promise<boolean> {
    if (!ObjectId.isValid(input.assignmentId)) return false;
    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(input.assignmentId),
        organizationId: input.organizationId,
        status: "active",
      },
      { $set: { status: "cancelled", updatedAt: input.at } },
    );
    return result.modifiedCount === 1;
  }
}
function toDocument(a: OrganizationAssignment): AssignmentDocument {
  return {
    _id: new ObjectId(a.id),
    organizationId: a.organizationId,
    resource: a.resource,
    cohortIds: [...a.cohortIds],
    learnerUserIds: [...a.learnerUserIds],
    createdByUserId: a.createdByUserId,
    status: a.status,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}
function toAssignment(d: AssignmentDocument): OrganizationAssignment {
  const assignment = createOrganizationAssignment({
    id: d._id.toHexString(),
    organizationId: d.organizationId,
    resource: d.resource,
    cohortIds: d.cohortIds,
    learnerUserIds: d.learnerUserIds,
    createdByUserId: d.createdByUserId,
    at: d.createdAt,
  });
  return Object.freeze({
    ...assignment,
    status: d.status,
    updatedAt: d.updatedAt,
  });
}
