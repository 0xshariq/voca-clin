export type RequiredLearningActivity = Readonly<{
  activityId: string;
  activityVersion: number;
  publishedVersionId: string;
}>;

export type CompletionCurriculum = Readonly<{
  id: string;
  version: number;
  requiredActivities: readonly RequiredLearningActivity[];
}>;

export interface CompletionCurriculumReader {
  getPublishedForCompletion(input: {
    curriculumId: string;
    curriculumVersion: number;
  }): Promise<CompletionCurriculum | null>;
}
