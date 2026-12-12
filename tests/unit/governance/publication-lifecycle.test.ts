import { describe, expect, it } from "vitest";
import {
  ContentRecordInvariantError,
  createContentRecord,
  transitionContentRecord,
} from "@/server/modules/governance/domain/content-record/content-record";
import {
  ContentReviewInvariantError,
  decideContentReview,
  startContentReview,
} from "@/server/modules/governance/domain/review/content-review";

const at = new Date("2026-12-08T12:00:00.000Z");
const version = {
  module: "curriculum",
  contentId: "lesson-1",
  versionId: "v1",
};

describe("content review and publication lifecycle", () => {
  it("allows publication only after the record enters review", () => {
    const record = createContentRecord({
      id: "record-1",
      contentType: "lesson",
      owner: { type: "platform", id: "voca-clin" },
      createdByUserId: "staff-1",
      createdAt: at,
    });

    expect(() => transitionContentRecord(record, "published", at)).toThrow(
      ContentRecordInvariantError,
    );
    expect(
      transitionContentRecord(
        transitionContentRecord(record, "in-review", at),
        "published",
        at,
      ).status,
    ).toBe("published");
  });

  it("keeps review decisions tied to an exact content version and immutable", () => {
    const review = startContentReview({
      id: "review-1",
      contentId: "record-1",
      version,
      startedByUserId: "staff-1",
      startedAt: at,
    });
    const approved = decideContentReview(review, {
      decision: "approved",
      reviewerUserId: "reviewer-1",
      reason: "Review complete",
      decidedAt: at,
    });

    expect(approved).toMatchObject({
      decision: "approved",
      version,
      reviewerUserId: "reviewer-1",
    });
    expect(() =>
      decideContentReview(approved, {
        decision: "rejected",
        reviewerUserId: "reviewer-1",
        reason: "Changed decision",
        decidedAt: at,
      }),
    ).toThrow();
  });

  it("prevents the review submitter from deciding their own review", () => {
    const review = startContentReview({
      id: "review-1",
      contentId: "record-1",
      version,
      startedByUserId: "author-1",
      startedAt: at,
    });

    expect(() =>
      decideContentReview(review, {
        decision: "approved",
        reviewerUserId: "author-1",
        reason: "Self-approval",
        decidedAt: at,
      }),
    ).toThrow(ContentReviewInvariantError);
  });
});
