export { getConsentHistory } from "./application/consent/get-consent-history";
export { isConsentActive } from "./application/consent/has-active-consent";
export {
  ConsentPurposeUnavailableError,
  recordConsent,
} from "./application/consent/record-consent";
export {
  associateLearningRecordWithGoal,
  listGoalLearningAssociations,
  removeLearningRecordGoalAssociation,
} from "./application/goals/associate-learning-record-with-goal";
export { createLearningGoalForLearner } from "./application/goals/create-learning-goal";
export { getLearningGoalForLearner } from "./application/goals/get-learning-goal";
export { listLearningGoalsForLearner } from "./application/goals/list-learning-goals";
export {
  changeLearningGoalStatus,
  updateLearningGoalForLearner,
} from "./application/goals/update-learning-goal";
export { getPreferences } from "./application/preferences/get-preferences";
export { updatePreferences } from "./application/preferences/update-preferences";
export { getProfile } from "./application/profile/get-profile";
export { updateProfile } from "./application/profile/update-profile";
export {
  type ConsentDecision,
  ConsentInvariantError,
  type ConsentRecord,
  createConsentRecord,
  createWithdrawalRecord,
  hasActiveConsent,
} from "./domain/consent/consent-record";
export type { GoalLearningAssociation } from "./domain/goals/goal-learning-association";
export type {
  LearningGoal,
  LearningGoalStatus,
} from "./domain/goals/learning-goal";
export {
  createDefaultUserPreferences,
  createUserPreferences,
  type InterfaceLanguage,
  PreferencesInvariantError,
  supportedInterfaceLanguages,
  type UserPreferences,
} from "./domain/preferences/user-preferences";
export {
  createLearnerProfile,
  type LearnerProfile,
  ProfileInvariantError,
  renameLearnerProfile,
} from "./domain/profile/profile";
export type {
  ApprovedConsentPurpose,
  ApprovedConsentPurposeReader,
} from "./ports/consent-purpose-reader";
export type { ConsentRepository } from "./ports/consent-repository";
export type {
  GoalAssociationAuthorizer,
  GoalLinkedLearningRecord,
} from "./ports/goal-association-authorizer";
export type { GoalLearningAssociationRepository } from "./ports/goal-learning-association-repository";
export type { LearningGoalRepository } from "./ports/learning-goal-repository";
export type { PreferencesRepository } from "./ports/preferences-repository";
export type { ProfileRepository } from "./ports/profile-repository";
export type { ReferenceDataReader } from "./ports/reference-data-reader";
