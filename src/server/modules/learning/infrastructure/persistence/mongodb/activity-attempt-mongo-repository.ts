import "server-only";

import {
  type Collection,
  type Db,
  type Document,
  MongoServerError,
  ObjectId,
} from "mongodb";
import type {
  ActivityAttempt,
  ActivityAttemptStatus,
} from "../../../domain/activity/activity-attempt";
import {
  type ActivityType,
  activityTypeSchema,
} from "../../../domain/activity/activity-content";
import {
  type ActivityResponse,
  activityResponseSchema,
} from "../../../domain/activity/activity-response";
import type { ActivityAttemptRepository } from "../../../ports/activity-attempt-repository";

export const activityAttemptsCollectionName = "activity_attempts";

type ActivityAttemptDocument = Document & {
  _id: ObjectId;
  learnerUserId: string;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityType;
  learningEnrolmentId: string | null;
  organizationAssignmentId: string | null;
  idempotencyKey: string;
  status: ActivityAttemptStatus;
  response: ActivityResponse | null;
  revision: number;
  startedAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
};

export class ActivityAttemptMongoRepository
  implements ActivityAttemptRepository
{
  private readonly collection: Collection<ActivityAttemptDocument>;

  constructor(database: Db) {
    this.collection = database.collection(activityAttemptsCollectionName);
  }

  async findByIdForLearner(input: {
    attemptId: string;
    learnerUserId: string;
  }): Promise<ActivityAttempt | null> {
    if (!ObjectId.isValid(input.attemptId)) return null;
    const document = await this.collection.findOne({
      _id: new ObjectId(input.attemptId),
      learnerUserId: input.learnerUserId,
    });
    return document ? toActivityAttempt(document) : null;
  }

  async hasCompletedActivity(
    input: Parameters<ActivityAttemptRepository["findLatestForActivity"]>[0],
  ): Promise<boolean> {
    return (
      (await this.collection.findOne(
        { ...input, status: "completed" },
        { projection: { _id: 1 } },
      )) !== null
    );
  }

  async findLatestForActivity(input: {
    learnerUserId: string;
    activityId: string;
    activityVersion: number;
    publishedVersionId: string;
    learningEnrolmentId: string | null;
    organizationAssignmentId: string | null;
  }): Promise<ActivityAttempt | null> {
    const document = await this.collection.findOne(input, {
      sort: { updatedAt: -1, _id: -1 },
    });
    return document ? toActivityAttempt(document) : null;
  }

  async findByIdempotencyKey(input: {
    learnerUserId: string;
    idempotencyKey: string;
  }): Promise<ActivityAttempt | null> {
    const document = await this.collection.findOne(input);
    return document ? toActivityAttempt(document) : null;
  }

  async listByLearnerPage(input: {
    learnerUserId: string;
    afterAttemptId: string | null;
    limit: number;
  }): Promise<
    Readonly<{
      attempts: readonly ActivityAttempt[];
      nextCursor: string | null;
      hasMore: boolean;
    }>
  > {
    if (
      !input.learnerUserId.trim() ||
      !Number.isSafeInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 100 ||
      (input.afterAttemptId !== null && !ObjectId.isValid(input.afterAttemptId))
    ) {
      throw new Error("The learning evidence page request is invalid.");
    }
    const filter = {
      learnerUserId: input.learnerUserId,
      ...(input.afterAttemptId
        ? { _id: { $gt: new ObjectId(input.afterAttemptId) } }
        : {}),
    };
    const documents = await this.collection
      .find(filter)
      .sort({ _id: 1 })
      .limit(input.limit + 1)
      .toArray();
    const hasMore = documents.length > input.limit;
    const page = documents.slice(0, input.limit).map(toActivityAttempt);
    return Object.freeze({
      attempts: Object.freeze(page),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      hasMore,
    });
  }

  async createOrGet(
    attempt: ActivityAttempt,
  ): Promise<Readonly<{ attempt: ActivityAttempt; created: boolean }>> {
    try {
      await this.collection.insertOne(toDocument(attempt));
      return Object.freeze({ attempt, created: true });
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) {
        throw error;
      }

      const existing = await this.findByIdempotencyKey({
        learnerUserId: attempt.learnerUserId,
        idempotencyKey: attempt.idempotencyKey,
      });
      if (!existing) throw error;
      return Object.freeze({ attempt: existing, created: false });
    }
  }

  async updateIfRevision(input: {
    attempt: ActivityAttempt;
    expectedRevision: number;
  }): Promise<boolean> {
    const { attempt, expectedRevision } = input;
    if (
      !ObjectId.isValid(attempt.id) ||
      attempt.revision !== expectedRevision + 1
    ) {
      return false;
    }

    const result = await this.collection.updateOne(
      {
        _id: new ObjectId(attempt.id),
        learnerUserId: attempt.learnerUserId,
        status: "in_progress",
        revision: expectedRevision,
      },
      {
        $set: {
          status: attempt.status,
          response: attempt.response,
          revision: attempt.revision,
          updatedAt: attempt.updatedAt,
          completedAt: attempt.completedAt,
        },
      },
    );
    return result.modifiedCount === 1;
  }
}

function toDocument(attempt: ActivityAttempt): ActivityAttemptDocument {
  if (!ObjectId.isValid(attempt.id)) {
    throw new Error("Activity attempt IDs must be valid MongoDB ObjectIds.");
  }
  return {
    _id: new ObjectId(attempt.id),
    learnerUserId: attempt.learnerUserId,
    activityId: attempt.activityId,
    activityVersion: attempt.activityVersion,
    publishedVersionId: attempt.publishedVersionId,
    activityType: attempt.activityType,
    learningEnrolmentId: attempt.learningEnrolmentId,
    organizationAssignmentId: attempt.organizationAssignmentId,
    idempotencyKey: attempt.idempotencyKey,
    status: attempt.status,
    response: attempt.response,
    revision: attempt.revision,
    startedAt: attempt.startedAt,
    updatedAt: attempt.updatedAt,
    completedAt: attempt.completedAt,
  };
}

function toActivityAttempt(document: ActivityAttemptDocument): ActivityAttempt {
  if (
    !ObjectId.isValid(document._id) ||
    !document.learnerUserId.trim() ||
    !document.activityId.trim() ||
    !document.publishedVersionId.trim() ||
    !document.idempotencyKey.trim() ||
    !Number.isSafeInteger(document.activityVersion) ||
    document.activityVersion < 1 ||
    !Number.isSafeInteger(document.revision) ||
    document.revision < 0 ||
    (document.status !== "in_progress" && document.status !== "completed")
  ) {
    throw new Error("Persisted activity attempt state is invalid.");
  }
  const activityType = activityTypeSchema.parse(document.activityType);
  const response =
    document.response === null
      ? null
      : activityResponseSchema.parse(document.response);
  if (response && response.type !== activityType) {
    throw new Error("Persisted response type does not match the activity.");
  }
  if (
    Number.isNaN(document.startedAt.getTime()) ||
    Number.isNaN(document.updatedAt.getTime()) ||
    (document.completedAt && Number.isNaN(document.completedAt.getTime())) ||
    (document.status === "completed" && !document.completedAt) ||
    (document.status === "in_progress" && document.completedAt)
  ) {
    throw new Error("Persisted activity attempt dates are invalid.");
  }

  return Object.freeze({
    id: document._id.toHexString(),
    learnerUserId: document.learnerUserId,
    activityId: document.activityId,
    activityVersion: document.activityVersion,
    publishedVersionId: document.publishedVersionId,
    activityType,
    learningEnrolmentId: document.learningEnrolmentId,
    organizationAssignmentId: document.organizationAssignmentId,
    idempotencyKey: document.idempotencyKey,
    status: document.status,
    response,
    revision: document.revision,
    startedAt: document.startedAt,
    updatedAt: document.updatedAt,
    completedAt: document.completedAt,
  });
}
