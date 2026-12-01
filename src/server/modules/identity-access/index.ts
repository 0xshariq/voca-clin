export { authorizeActor } from "./application/authorization/authorize-actor";
export { ensureInternalUser } from "./application/identity/ensure-internal-user";
export { resolveAuthenticatedActor } from "./application/identity/resolve-authenticated-actor";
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
export { createInternalUser, type InternalUser } from "./domain/user/user";
export {
  canTransitionUserStatus,
  getStatusUpdateTimestamp,
  type UserStatus,
  userStatuses,
} from "./domain/user/user-status";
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
export type { UserRepository } from "./ports/user-repository";
