import { IdentitySubjectDeletedError } from "../../domain/errors/identity-error";
import type { AuthenticationProvider } from "../../ports/authentication-provider";
import type { IdentityUnitOfWork } from "../../ports/identity-unit-of-work";
import { ensureInternalUser } from "./ensure-internal-user";

export type AuthenticatedActor = Readonly<{
  userId: string;
  status: "active" | "suspended" | "deactivated";
  secondFactorVerified: boolean;
  secondFactorVerifiedAgeMinutes?: number;
  sessionId?: string;
  sessionStartedAt?: Date;
}>;

export async function resolveAuthenticatedActor(
  dependencies: Readonly<{
    authenticationProvider: AuthenticationProvider;
    unitOfWork: IdentityUnitOfWork;
  }>,
): Promise<AuthenticatedActor | null> {
  const identity =
    await dependencies.authenticationProvider.getCurrentIdentity();
  if (!identity) {
    return null;
  }

  try {
    const actor = await ensureInternalUser(identity, {
      unitOfWork: dependencies.unitOfWork,
    });
    if (actor.status !== "active") {
      return null;
    }
    const resolved: {
      -readonly [K in keyof AuthenticatedActor]: AuthenticatedActor[K];
    } = {
      ...actor,
      secondFactorVerified: identity.secondFactorVerified === true,
    };
    if (identity.secondFactorVerifiedAgeMinutes !== undefined) {
      resolved.secondFactorVerifiedAgeMinutes =
        identity.secondFactorVerifiedAgeMinutes;
    }
    if (identity.sessionId) {
      resolved.sessionId = identity.sessionId;
    }
    if (identity.sessionStartedAt) {
      resolved.sessionStartedAt = identity.sessionStartedAt;
    }
    return resolved;
  } catch (error) {
    if (error instanceof IdentitySubjectDeletedError) {
      return null;
    }
    throw error;
  }
}
