import type {
  ActivityType,
  LanguageSkill,
} from "@/shared/contracts/learning/activity-content";

export type CompletedLearningEvidenceSource = Readonly<{
  id: string;
  learnerUserId: string;
  activityId: string;
  activityTitle: string | null;
  activityVersion: number;
  publishedVersionId: string;
  activityType: ActivityType;
  activitySkills: readonly LanguageSkill[];
  learningEnrolmentId: string | null;
  organizationAssignmentId: string | null;
  status: "in_progress" | "completed";
  completedAt: Date | null;
  sourceVersionVerified: boolean;
  participationEligible: boolean;
  performanceOutcomes: readonly Readonly<{
    partId: string;
    correct: boolean;
  }>[];
}>;

export type LearningEvidenceSourcePage = Readonly<{
  sources: readonly CompletedLearningEvidenceSource[];
  nextCursor: string | null;
  hasMore: boolean;
}>;

export interface EvidenceSourceReader {
  listEvidenceSources(input: {
    learnerUserId: string;
    afterSourceId: string | null;
    limit: number;
  }): Promise<LearningEvidenceSourcePage>;
}
