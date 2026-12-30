import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  MongoServerError,
  ObjectId,
} from "mongodb";
import {
  createLearningActivity,
  type LearningActivity,
  LearningActivityVersionConflictError,
} from "../../../domain/activity/learning-activity";
import type {
  LearningActivityRepository,
  LearningActivityVersion,
} from "../../../ports/learning-activity-repository";

export const learningActivitiesCollectionName = "learning_activities";

type LearningActivityDocument = Document & {
  _id: ObjectId;
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
  content: unknown;
  evaluation: unknown | null;
};

export class LearningActivityMongoRepository
  implements LearningActivityRepository
{
  private readonly collection: Collection<LearningActivityDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(learningActivitiesCollectionName);
  }

  async findByPublishedVersion(input: {
    activityId: string;
    publishedVersionId: string;
  }): Promise<LearningActivityVersion | null> {
    const document = await this.collection.findOne(input);
    return document ? toLearningActivityVersion(document) : null;
  }

  async listActivityIds(input: {
    afterActivityId?: string;
    limit: number;
  }): Promise<readonly string[]> {
    if (!Number.isSafeInteger(input.limit) || input.limit < 1) {
      throw new RangeError("Activity list limit must be a positive integer.");
    }

    const documents = await this.collection
      .aggregate<{ _id: string }>([
        { $group: { _id: "$activityId" } },
        ...(input.afterActivityId
          ? [{ $match: { _id: { $gt: input.afterActivityId } } }]
          : []),
        { $sort: { _id: 1 } },
        { $limit: input.limit },
      ])
      .toArray();
    return Object.freeze(documents.map(({ _id }) => String(_id)));
  }

  async registerVersion(
    input: Readonly<{
      activity: LearningActivity;
      publishedVersionId: string;
    }>,
  ): Promise<Readonly<{ version: LearningActivityVersion; created: boolean }>> {
    const publishedVersionId = input.publishedVersionId.trim();
    if (!publishedVersionId || publishedVersionId.length > 128) {
      throw new TypeError("Published content version ID must be valid.");
    }

    const version: LearningActivityVersion = Object.freeze({
      activity: input.activity,
      publishedVersionId,
    });
    const document: LearningActivityDocument = {
      _id: new ObjectId(),
      activityId: input.activity.content.id,
      activityVersion: input.activity.content.version,
      publishedVersionId,
      content: input.activity.content,
      evaluation: input.activity.evaluation,
    };

    try {
      await this.collection.insertOne(document, { session: this.session });
      return Object.freeze({ version, created: true });
    } catch (error) {
      if (
        this.session ||
        !(error instanceof MongoServerError) ||
        error.code !== 11000
      ) {
        throw error;
      }

      const [byPublishedId, byActivityVersion] = await Promise.all([
        this.collection.findOne({
          activityId: document.activityId,
          publishedVersionId,
        }),
        this.collection.findOne({
          activityId: document.activityId,
          activityVersion: document.activityVersion,
        }),
      ]);
      if (!byPublishedId && !byActivityVersion) throw error;
      if (
        byPublishedId &&
        byActivityVersion &&
        byPublishedId._id.equals(byActivityVersion._id) &&
        isSameVersionPayload(byPublishedId, document)
      ) {
        return Object.freeze({
          version: toLearningActivityVersion(byPublishedId),
          created: false,
        });
      }
      throw new LearningActivityVersionConflictError();
    }
  }
}

function toLearningActivityVersion(
  document: LearningActivityDocument,
): LearningActivityVersion {
  const activity = createLearningActivity({
    content: document.content,
    evaluation: document.evaluation ?? undefined,
  });
  if (
    !document.publishedVersionId.trim() ||
    activity.content.id !== document.activityId ||
    activity.content.version !== document.activityVersion
  ) {
    throw new Error("Persisted activity identity does not match its payload.");
  }
  return Object.freeze({
    activity,
    publishedVersionId: document.publishedVersionId,
  });
}

function isSameVersionPayload(
  existing: LearningActivityDocument,
  incoming: LearningActivityDocument,
): boolean {
  return (
    existing.activityVersion === incoming.activityVersion &&
    JSON.stringify(existing.content) === JSON.stringify(incoming.content) &&
    JSON.stringify(existing.evaluation) === JSON.stringify(incoming.evaluation)
  );
}
