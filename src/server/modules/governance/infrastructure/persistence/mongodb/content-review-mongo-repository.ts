import "server-only";

import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  ObjectId,
} from "mongodb";
import {
  type ContentReview,
  decideContentReview,
  startContentReview,
} from "../../../domain/review/content-review";
import type { ContentReviewRepository } from "../../../ports/content-review-repository";

export const contentReviewsCollectionName = "governance_content_reviews";

type ContentReviewDocument = Document & {
  _id: ObjectId;
  qualification?: ContentReview["qualification"];
  contentId: string;
  version: ContentReview["version"];
  startedByUserId: string;
  assignedReviewerId?: string;
  decision: ContentReview["decision"];
  reviewerUserId: string | null;
  decisionReason: string | null;
  startedAt: Date;
  decidedAt: Date | null;
};

export class ContentReviewMongoRepository implements ContentReviewRepository {
  private readonly collection: Collection<ContentReviewDocument>;

  constructor(
    database: Db,
    private readonly session?: ClientSession,
  ) {
    this.collection = database.collection(contentReviewsCollectionName);
  }

  async create(review: ContentReview): Promise<void> {
    await this.collection.insertOne(
      {
        _id: toObjectId(review.id),
        contentId: review.contentId,
        version: review.version,
        startedByUserId: review.startedByUserId,
        assignedReviewerId: review.assignedReviewerId,
        decision: review.decision,
        reviewerUserId: review.reviewerUserId,
        decisionReason: review.decisionReason,
        startedAt: review.startedAt,
        decidedAt: review.decidedAt,
      },
      { session: this.session },
    );
  }

  async findById(id: string): Promise<ContentReview | null> {
    if (!ObjectId.isValid(id)) return null;
    const document = await this.collection.findOne(
      { _id: new ObjectId(id) },
      { session: this.session },
    );
    return document ? toContentReview(document) : null;
  }

  async findLatestForVersion(input: {
    contentId: string;
    version: ContentReview["version"];
  }): Promise<ContentReview | null> {
    const document = await this.collection.findOne(
      {
        contentId: input.contentId,
        "version.module": input.version.module,
        "version.contentId": input.version.contentId,
        "version.versionId": input.version.versionId,
      },
      {
        session: this.session,
        sort: { startedAt: -1, _id: -1 },
      },
    );
    return document ? toContentReview(document) : null;
  }

  async update(
    review: ContentReview,
    expectedDecision: "pending",
  ): Promise<boolean> {
    if (!ObjectId.isValid(review.id)) return false;
    const result = await this.collection.updateOne(
      { _id: new ObjectId(review.id), decision: expectedDecision },
      {
        $set: {
          qualification: review.qualification,
          decision: review.decision,
          reviewerUserId: review.reviewerUserId,
          decisionReason: review.decisionReason,
          decidedAt: review.decidedAt,
        },
      },
      { session: this.session },
    );
    return result.modifiedCount === 1;
  }
}

function toObjectId(id: string): ObjectId {
  if (!ObjectId.isValid(id)) {
    throw new Error("Content review IDs must be valid MongoDB ObjectIds.");
  }
  return new ObjectId(id);
}

function toContentReview(document: ContentReviewDocument): ContentReview {
  const review = startContentReview({
    id: document._id.toHexString(),
    contentId: document.contentId,
    version: document.version,
    startedByUserId: document.startedByUserId,
    assignedReviewerId: document.assignedReviewerId,
    startedAt: document.startedAt,
  });
  if (document.decision === "pending") return review;
  return {
    ...decideContentReview(review, {
      decision: document.decision,
      reviewerUserId: document.reviewerUserId ?? "",
      reason: document.decisionReason ?? "",
      decidedAt: document.decidedAt ?? new Date(Number.NaN),
    }),
    qualification: document.qualification,
  };
}
