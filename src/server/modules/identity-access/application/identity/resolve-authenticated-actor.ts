import { IdentitySubjectDeletedError } from "../../domain/errors/identity-error";
import type { AuthenticationProvider } from "../../ports/authentication-provider";
import type { IdentityUnitOfWork } from "../../ports/identity-unit-of-work";
import { ensureInternalUser } from "./ensure-internal-user";

export type AuthenticatedActor = Readonly<{
  userId: string;
  status: "active" | "suspended" | "deactivated";
  secondFactorVerified: boolean;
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
    return actor.status === "active"
      ? {
          ...actor,
          secondFactorVerified: identity.secondFactorVerified === true,
        }
      : null;
  } catch (error) {
    if (error instanceof IdentitySubjectDeletedError) {
      return null;
    }
    throw error;
  }
}
