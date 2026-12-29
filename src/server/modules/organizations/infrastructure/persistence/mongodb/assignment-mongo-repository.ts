import { requireCapacity } from "@/server/infrastructure/persistence/mongodb/resource-capacity";
import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type {
  AssignmentResource,
  AssignmentStatus,
  OrganizationAssignment,
} from "../../../domain/assignment/organization-assignment";
import { createOrganizationAssignment } from "../../../domain/assignment/organization-assignment";
import type { AssignmentRepository } from "../../../ports/assignment-repository";
import { organizationCohortsCollectionName } from "./cohort-mongo-repository";
import { organizationMembershipsCollectionName } from "./membership-mongo-repository";

export const organizationAssignmentsCollectionName = "organization_assignments";

type LegacyAssignmentStatus = AssignmentStatus | "active";

type AssignmentDocument = Document & {
  _id: ObjectId;
  organizationId: string;
  title?: string;
  description?: string;
  resource: AssignmentResource;
  cohortIds: string[];
  learnerUserIds: string[];
  availableFrom?: Date | null;
  dueAt?: Date | null;
  attemptLimit?: number | null;
  revision?: number;
  createdByUserId: string;
  status: LegacyAssignmentStatus;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date | null;
  deadlineSetAt?: Date | null;
  cancelledAt?: Date | null;
};

export class AssignmentMongoRepository implements AssignmentRepository {
  private readonly collection: Collection<AssignmentDocument>;
  constructor(
    private readonly database: Db,
    private readonly onChange?: (
      assignment: OrganizationAssignment,
      previous: OrganizationAssignment,
      session: import("mongodb").ClientSession,
    ) => Promise<void>,
  ) {
    this.collection = database.collection(
      organizationAssignmentsCollectionName,
    );
  }

  async create(assignment: OrganizationAssignment): Promise<void> {
    assertRecipients(assignment);
    const session = this.database.client.startSession();
    try {
      await session.withTransaction(async () => {
        await this.validateTargets(assignment, session);
        if (assignment.status === "published")
          await requireCapacity(
            this.database,
            session,
            { kind: "institution", id: assignment.organizationId },
            "assignments",
            organizationAssignmentsCollectionName,
            {
              organizationId: assignment.organizationId,
              status: { $in: ["published", "active"] },
            },
          );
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
    assignment: OrganizationAssignment;
    expectedRevision: number;
    requiredStatus?: AssignmentStatus;
  }): Promise<boolean> {
    const assignment = input.assignment;
    if (!ObjectId.isValid(assignment.id)) return false;
    assertRecipients(assignment);
    const session = this.database.client.startSession();
    try {
      let modified = false;
      await session.withTransaction(async () => {
        await this.validateTargets(assignment, session);
        const filter: Document = {
          _id: new ObjectId(assignment.id),
          organizationId: assignment.organizationId,
          revision: input.expectedRevision,
        };
        if (input.requiredStatus) {
          filter.status =
            input.requiredStatus === "published"
              ? { $in: ["published", "active"] }
              : input.requiredStatus;
        } else if (
          assignment.status === "published" &&
          (
            await this.collection.findOne(
              {
                _id: new ObjectId(assignment.id),
                organizationId: assignment.organizationId,
                revision: input.expectedRevision,
              },
              { session, projection: { status: 1 } },
            )
          )?.status === "active"
        ) {
          // Legacy active records are still published; allow in-place updates.
          delete filter.status;
        }
        const previous = await this.collection.findOne(filter, { session });
        if (
          previous &&
          assignment.status === "published" &&
          previous.status === "draft"
        )
          await requireCapacity(
            this.database,
            session,
            { kind: "institution", id: assignment.organizationId },
            "assignments",
            organizationAssignmentsCollectionName,
            {
              organizationId: assignment.organizationId,
              status: { $in: ["published", "active"] },
            },
          );
        const result = await this.collection.updateOne(
          filter,
          {
            $set: {
              title: assignment.title,
              description: assignment.description,
              resource: assignment.resource,
              cohortIds: [...assignment.cohortIds],
              learnerUserIds: [...assignment.learnerUserIds],
              availableFrom: assignment.availableFrom,
              dueAt: assignment.dueAt,
              deadlineSetAt: assignment.deadlineSetAt ?? null,
              attemptLimit: assignment.attemptLimit,
              revision: assignment.revision,
              status: assignment.status,
              publishedAt: assignment.publishedAt,
              cancelledAt: assignment.cancelledAt,
              updatedAt: assignment.updatedAt,
            },
          },
          { session },
        );
        modified = result.modifiedCount === 1;
        if (modified && previous && this.onChange)
          await this.onChange(assignment, toAssignment(previous), session);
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
        status: { $in: ["published", "active", "draft"] },
      },
      {
        $set: {
          status: "cancelled",
          cancelledAt: input.at,
          updatedAt: input.at,
        },
        $inc: { revision: 1 },
      },
    );
    return result.modifiedCount === 1;
  }

  private async validateTargets(
    assignment: OrganizationAssignment,
    session: import("mongodb").ClientSession,
  ): Promise<void> {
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
  }
}

function assertRecipients(assignment: OrganizationAssignment): void {
  if (!assignment.cohortIds.length && !assignment.learnerUserIds.length)
    throw new Error("An assignment must target at least one recipient.");
}

function toDocument(a: OrganizationAssignment): AssignmentDocument {
  return {
    _id: new ObjectId(a.id),
    organizationId: a.organizationId,
    title: a.title,
    description: a.description,
    resource: a.resource,
    cohortIds: [...a.cohortIds],
    learnerUserIds: [...a.learnerUserIds],
    availableFrom: a.availableFrom,
    dueAt: a.dueAt,
    deadlineSetAt: a.deadlineSetAt ?? null,
    attemptLimit: a.attemptLimit,
    revision: a.revision,
    createdByUserId: a.createdByUserId,
    status: a.status,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    publishedAt: a.publishedAt,
    cancelledAt: a.cancelledAt,
  };
}

function toAssignment(d: AssignmentDocument): OrganizationAssignment {
  const base = createOrganizationAssignment({
    id: d._id.toHexString(),
    organizationId: d.organizationId,
    title: d.title ?? "",
    description: d.description ?? "",
    resource: d.resource,
    cohortIds: d.cohortIds,
    learnerUserIds: d.learnerUserIds,
    availableFrom: d.availableFrom ?? null,
    dueAt: d.dueAt ?? null,

    attemptLimit: d.attemptLimit ?? null,
    createdByUserId: d.createdByUserId,
    at: d.createdAt,
  });
  const status: AssignmentStatus =
    d.status === "active" ? "published" : d.status;
  return Object.freeze({
    ...base,
    deadlineSetAt: d.deadlineSetAt ?? null,
    status,
    revision: d.revision ?? 0,
    updatedAt: d.updatedAt,
    publishedAt: d.publishedAt ?? (status === "published" ? d.createdAt : null),
    cancelledAt: d.cancelledAt ?? null,
  });
}
