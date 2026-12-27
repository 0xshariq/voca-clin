export { completeActivityAttempt } from "./application/activity/complete-activity-attempt";
export { resumeActivityAttempt } from "./application/activity/resume-activity-attempt";
export { saveActivityResponse } from "./application/activity/save-activity-response";
export { startActivityAttempt } from "./application/activity/start-activity-attempt";
export { getLearningContent } from "./application/delivery/get-learning-content";
export { enrolInLearningResource } from "./application/enrolment/enrol-in-learning-resource";
export {
  countCompletedRequiredActivities,
  evaluateLearningEnrolmentCompletion,
  type LearningCompletionEvaluation,
  type LearningCompletionReason,
} from "./application/enrolment/evaluate-learning-enrolment-completion";
export { provisionInstitutionalEnrolment } from "./application/enrolment/provision-institutional-enrolment";
export { withdrawLearningEnrolment } from "./application/enrolment/withdraw-learning-enrolment";
export { listLearningEvidenceSources } from "./application/evidence/list-evidence-sources";
export { explainLearningRecommendation } from "./application/learning-path/explain-learning-recommendation";
export { generateLearningPath } from "./application/learning-path/generate-learning-path";
export {
  getLearnerLearningSummary,
  type LearnerLearningSummary,
  type LearnerLearningSummaryDay,
  type LearnerRecentActivity,
} from "./application/summary/get-learner-learning-summary";
export {
  type ActivityAttempt,
  ActivityAttemptConflictError,
  ActivityAttemptInvariantError,
  type ActivityAttemptStatus,
  completeActivityAttempt as completeActivityAttemptDomain,
  createActivityAttempt,
  isActivityResponseComplete,
  saveActivityResponse as saveActivityResponseDomain,
} from "./domain/activity/activity-attempt";
export {
  type ActivityContent,
  type ActivityEvaluation,
  type ActivityType,
  activityContentSchema,
  activityEvaluationSchema,
  activitySchemaVersion,
  activityTypeSchema,
  activityTypes,
  type LanguageSkill,
  languageSkillSchema,
  languageSkills,
  type MediaReference,
  mediaReferenceSchema,
  type ReadingBlock,
  readingBlockSchema,
} from "./domain/activity/activity-content";
export {
  type ActivityFeedback,
  type ActivityPartFeedback,
  evaluateActivityResponse,
} from "./domain/activity/activity-evaluation";
export {
  type ActivityResponse,
  activityResponseSchema,
} from "./domain/activity/activity-response";
export {
  createLearningActivity,
  getLearnerActivityContent,
  type LearningActivity,
  LearningActivityInvariantError,
  LearningActivityVersionConflictError,
} from "./domain/activity/learning-activity";
export {
  completeLearningEnrolment,
  createLearningEnrolment,
  type LearningEnrolment,
  type LearningEnrolmentContext,
  LearningEnrolmentInvariantError,
  type LearningEnrolmentStatus,
  withdrawLearningEnrolment as withdrawLearningEnrolmentDomain,
} from "./domain/enrolment/learning-enrolment";
export {
  type CompletionCurriculumStructure,
  learningContentModule,
  type RequiredActivityReference,
  requiredActivityReferences,
} from "./domain/enrolment/required-activity-references";
export {
  generateLearningPathRecommendations,
  type LearningPathCandidate,
  type LearningPathRecommendation,
} from "./domain/learning-path/learning-path-recommendation";
export { ActivityAttemptMongoRepository } from "./infrastructure/persistence/mongodb/activity-attempt-mongo-repository";
export { LearningActivityMongoRepository } from "./infrastructure/persistence/mongodb/learning-activity-mongo-repository";
export { LearningEnrolmentMongoRepository } from "./infrastructure/persistence/mongodb/learning-enrolment-mongo-repository";
export { learningMigrations } from "./infrastructure/persistence/mongodb/migrations";
export type {
  ActivityAttemptRepository,
  CompletedActivityAttempt,
  CompletedActivitySummary,
  DailyCompletedActivityCount,
} from "./ports/activity-attempt-repository";
export type { AuthorizedActivityReader } from "./ports/authorized-activity-reader";
export type {
  CompletionCurriculum,
  CompletionCurriculumReader,
  RequiredLearningActivity,
} from "./ports/completion-curriculum-reader";
export type { CurriculumReader } from "./ports/curriculum-reader";
export type { LearningEntitlementReader } from "./ports/entitlement-reader";
export type {
  LearningActivityRepository,
  LearningActivityVersion,
} from "./ports/learning-activity-repository";
export type { LearningGoalReader } from "./ports/learning-goal-reader";
export type {
  GoalLearningPathContext,
  LearningPathCandidateReader,
  LearningPathCandidates,
  LearningPathGoalReader,
} from "./ports/learning-path-readers";
export type {
  LearningEnrolmentIdentity,
  LearningRepository,
} from "./ports/learning-repository";
