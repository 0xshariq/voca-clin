export { getConsentHistory } from "./application/consent/get-consent-history";
export { isConsentActive } from "./application/consent/has-active-consent";
export {
  ConsentPurposeUnavailableError,
  recordConsent,
} from "./application/consent/record-consent";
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
export type { PreferencesRepository } from "./ports/preferences-repository";
export type { ProfileRepository } from "./ports/profile-repository";
export type { ReferenceDataReader } from "./ports/reference-data-reader";
