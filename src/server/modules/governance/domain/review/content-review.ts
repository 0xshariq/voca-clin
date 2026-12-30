import type { ContentReference } from "../content-record/content-record";
import type { QualificationSnapshot } from "./reviewer-qualification";

export type ContentReviewDecision = "pending" | "approved" | "rejected";

export type ContentReview = Readonly<{
  id: string;
  contentId: string;
  version: ContentReference;
  startedByUserId: string;
  assignedReviewerId?: string;
  decision: ContentReviewDecision;
  reviewerUserId: string | null;
  qualification?: QualificationSnapshot;
  decisionReason: string | null;
  startedAt: Date;
  decidedAt: Date | null;
}>;

export class ContentReviewInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentReviewInvariantError";
  }
}

export function startContentReview(
  input: Readonly<{
    id: string;
    contentId: string;
    version: ContentReference;
    startedByUserId: string;
    assignedReviewerId?: string;
    startedAt: Date;
  }>,
): ContentReview {
  const id = input.id.trim();
  const contentId = input.contentId.trim();
  const startedByUserId = input.startedByUserId.trim();
  const version = normalizeVersion(input.version);

  if (!id || !contentId || !startedByUserId) {
    throw new ContentReviewInvariantError(
      "Review identity, content, and submitting user are required.",
    );
  }
  if (Number.isNaN(input.startedAt.getTime())) {
    throw new ContentReviewInvariantError("Review start time must be valid.");
  }

  return Object.freeze({
    id,
    contentId,
    version,
    startedByUserId,
    ...(input.assignedReviewerId
      ? { assignedReviewerId: input.assignedReviewerId }
      : {}),
    decision: "pending",
    reviewerUserId: null,
    decisionReason: null,
    startedAt: input.startedAt,
    decidedAt: null,
  });
}

export function decideContentReview(
  review: ContentReview,
  input: Readonly<{
    decision: Exclude<ContentReviewDecision, "pending">;
    reviewerUserId: string;
    reason: string;
    decidedAt: Date;
  }>,
): ContentReview {
  const reviewerUserId = input.reviewerUserId.trim();
  const reason = input.reason.trim();
  if (review.decision !== "pending") {
    throw new ContentReviewInvariantError(
      "A completed content review cannot be changed.",
    );
  }
  if (!reviewerUserId || !reason) {
    throw new ContentReviewInvariantError(
      "A reviewer and decision reason are required.",
    );
  }
  if (review.assignedReviewerId && reviewerUserId !== review.assignedReviewerId)
    throw new ContentReviewInvariantError(
      "Only the assigned reviewer may decide.",
    );
  if (reviewerUserId === review.startedByUserId) {
    throw new ContentReviewInvariantError(
      "The user who submitted content for review cannot decide that review.",
    );
  }
  if (Number.isNaN(input.decidedAt.getTime())) {
    throw new ContentReviewInvariantError(
      "Review decision time must be valid.",
    );
  }

  return Object.freeze({
    ...review,
    decision: input.decision,
    reviewerUserId,
    decisionReason: reason,
    decidedAt: input.decidedAt,
  });
}

function normalizeVersion(version: ContentReference): ContentReference {
  const normalized = {
    module: version.module.trim(),
    contentId: version.contentId.trim(),
    versionId: version.versionId.trim(),
  };
  if (!normalized.module || !normalized.contentId || !normalized.versionId) {
    throw new ContentReviewInvariantError(
      "A complete content version reference is required for review.",
    );
  }
  return Object.freeze(normalized);
}
