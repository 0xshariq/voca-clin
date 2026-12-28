import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import { authenticationSecurityPolicy } from "../../domain/authentication-security-policy";
import {
  evaluateSession,
  hasFreshSensitiveReauthentication,
} from "../../domain/session-policy";
import type {
  AccessCapability,
  AccessPolicyProvider,
} from "../../ports/access-policy-provider";
import type { AuthenticationProvider } from "../../ports/authentication-provider";
import type { IdentityUnitOfWork } from "../../ports/identity-unit-of-work";
import type { MeaningfulActivityRepository } from "../../ports/meaningful-activity-repository";
import {
  type AuthenticatedActor,
  resolveAuthenticatedActor,
} from "../identity/resolve-authenticated-actor";

export type StaffAccessOutcome =
  | Readonly<{ status: "unauthenticated" }>
  | Readonly<{ status: "session-expired" }>
  | Readonly<{ status: "mfa-required" }>
  | Readonly<{ status: "reauth-required" }>
  | Readonly<{ status: "forbidden" }>
  | Readonly<{ status: "authorized"; actor: AuthenticatedActor }>;

export type StaffAccessDependencies = Readonly<{
  authenticationProvider: AuthenticationProvider;
  unitOfWork: IdentityUnitOfWork;
  accessPolicyProvider: AccessPolicyProvider;
  meaningfulActivityRepository: MeaningfulActivityRepository;
  now?: () => Date;
}>;

/**
 * Server-side staff authorization. Deny by default, authoritative for session
 * limits, mandatory MFA assurance and sensitive reauthentication freshness.
 */
export async function evaluateStaffAccess(
  input: Readonly<{
    permission: string;
    scope: string;
    capability: AccessCapability;
    sensitive?: boolean;
  }>,
  dependencies: StaffAccessDependencies,
): Promise<StaffAccessOutcome> {
  const actor = await resolveAuthenticatedActor({
    authenticationProvider: dependencies.authenticationProvider,
    unitOfWork: dependencies.unitOfWork,
  });
  if (!actor) {
    return Object.freeze({ status: "unauthenticated" });
  }

  const now = dependencies.now?.() ?? new Date();
  // Both limits are anchored to the provider's immutable session start and the
  // recorded user-initiated activity for that session. Without a verifiable
  // session start or session identity the session cannot be evaluated, so the
  // gate fails closed rather than letting a rolling token refresh reset them.
  if (
    actor.sessionId === undefined ||
    actor.sessionStartedAt === undefined ||
    Number.isNaN(actor.sessionStartedAt.getTime())
  ) {
    return Object.freeze({ status: "session-expired" });
  }
  const startedAt = actor.sessionStartedAt;
  const recorded = await dependencies.meaningfulActivityRepository.find({
    userId: actor.userId,
    sessionId: actor.sessionId,
  });
  const lastMeaningfulActivityAt =
    recorded && recorded.lastMeaningfulAt.getTime() > startedAt.getTime()
      ? recorded.lastMeaningfulAt
      : startedAt;
  const session = evaluateSession({
    subject: "staff",
    startedAt,
    lastMeaningfulActivityAt,
    now,
  });
  if (session.status === "expired") {
    return Object.freeze({ status: "session-expired" });
  }

  if (
    authenticationSecurityPolicy.staffMfaRequired &&
    !actor.secondFactorVerified
  ) {
    return Object.freeze({ status: "mfa-required" });
  }

  const decision = await dependencies.accessPolicyProvider.evaluate({
    userId: actor.userId,
    permission: input.permission,
    scope: input.scope,
    capability: input.capability,
    secondFactorVerified: actor.secondFactorVerified,
  });
  if (!decision.allowed) {
    return Object.freeze({ status: "forbidden" });
  }

  if (
    input.sensitive === true &&
    !hasFreshSensitiveReauthentication({
      secondFactorVerified: actor.secondFactorVerified,
      secondFactorVerifiedAgeMinutes: actor.secondFactorVerifiedAgeMinutes,
    })
  ) {
    return Object.freeze({ status: "reauth-required" });
  }

  return Object.freeze({ status: "authorized", actor });
}

export async function authorizeStaffActor(
  input: Readonly<{
    permission: string;
    scope: string;
    capability: AccessCapability;
    sensitive?: boolean;
  }>,
  dependencies: StaffAccessDependencies,
): Promise<AuthenticatedActor> {
  const outcome = await evaluateStaffAccess(input, dependencies);
  switch (outcome.status) {
    case "authorized":
      return outcome.actor;
    case "unauthenticated":
    case "session-expired":
      throw new ApplicationError(
        applicationErrorCodes.unauthenticated,
        outcome.status === "session-expired"
          ? "The staff session has expired. Sign in again to continue."
          : "Authentication is required.",
      );
    case "mfa-required":
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "Staff access requires verified multi-factor authentication.",
      );
    case "reauth-required":
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "This sensitive operation requires fresh multi-factor verification.",
      );
    case "forbidden":
      throw new ApplicationError(
        applicationErrorCodes.forbidden,
        "The actor is not authorized for this operation.",
      );
  }
}
