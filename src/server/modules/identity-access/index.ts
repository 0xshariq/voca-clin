export { authorizeActor } from "./application/authorization/authorize-actor";
export {
  authorizeStaffActor,
  evaluateStaffAccess,
  type StaffAccessDependencies,
  type StaffAccessOutcome,
} from "./application/authorization/evaluate-staff-access";
export { ensureInternalUser } from "./application/identity/ensure-internal-user";
export { resolveAuthenticatedActor } from "./application/identity/resolve-authenticated-actor";
export { recordMeaningfulActivity } from "./application/session/record-meaningful-activity";
export {
  type AuthenticationProviderId,
  type AuthIdentity,
  createAuthIdentity,
} from "./domain/auth-identity/auth-identity";
export { authenticationSecurityPolicy } from "./domain/authentication-security-policy";
export {
  IdentityInvariantError,
  IdentityMappingConflictError,
  IdentitySubjectDeletedError,
} from "./domain/errors/identity-error";
export {
  evaluateSession,
  hasFreshSensitiveReauthentication,
  isMeaningfulActivity,
  type MeaningfulActivityKind,
  meaningfulActivityKinds,
  nonMeaningfulActivityKinds,
  type SessionEvaluation,
} from "./domain/session-policy";
export { createInternalUser, type InternalUser } from "./domain/user/user";
export {
  canTransitionUserStatus,
  getStatusUpdateTimestamp,
  type UserStatus,
  userStatuses,
} from "./domain/user/user-status";
export { MeaningfulActivityMongoRepository } from "./infrastructure/persistence/mongodb/meaningful-activity-mongo-repository";
export type {
  AccessCapability,
  AccessDecision,
  AccessPolicyProvider,
} from "./ports/access-policy-provider";
export type { AuthIdentityRepository } from "./ports/auth-identity-repository";
export type {
  AuthenticationProvider,
  VerifiedProviderIdentity,
} from "./ports/authentication-provider";
export type { IdentitySubjectStateRepository } from "./ports/identity-subject-state-repository";
export type {
  IdentityRepositories,
  IdentityUnitOfWork,
} from "./ports/identity-unit-of-work";
export type {
  MeaningfulActivityRecord,
  MeaningfulActivityRepository,
} from "./ports/meaningful-activity-repository";
export type { UserRepository } from "./ports/user-repository";
