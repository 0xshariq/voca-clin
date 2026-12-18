import type { LearningActivity } from "../domain/activity/learning-activity";

export type LearningActivityVersion = Readonly<{
  activity: LearningActivity;
  publishedVersionId: string;
}>;

export interface LearningActivityRepository {
  findByPublishedVersion(input: {
    activityId: string;
    publishedVersionId: string;
  }): Promise<LearningActivityVersion | null>;
  listActivityIds(input: {
    afterActivityId?: string;
    limit: number;
  }): Promise<readonly string[]>;
  registerVersion(
    input: Readonly<{
      activity: LearningActivity;
      publishedVersionId: string;
    }>,
  ): Promise<Readonly<{ version: LearningActivityVersion; created: boolean }>>;
}
