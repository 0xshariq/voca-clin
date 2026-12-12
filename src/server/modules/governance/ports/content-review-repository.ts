import type { ContentReview } from "../domain/review/content-review";

export interface ContentReviewRepository {
  create(review: ContentReview): Promise<void>;
  findById(id: string): Promise<ContentReview | null>;
  findLatestForVersion(
    input: Readonly<{
      contentId: string;
      version: ContentReview["version"];
    }>,
  ): Promise<ContentReview | null>;
  update(review: ContentReview, expectedDecision: "pending"): Promise<boolean>;
}
