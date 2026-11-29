import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { AccessPolicyProvider } from "../../ports/access-policy-provider";
import type { AuthenticationProvider } from "../../ports/authentication-provider";
import type { IdentityUnitOfWork } from "../../ports/identity-unit-of-work";
import { resolveAuthenticatedActor } from "../identity/resolve-authenticated-actor";

export async function authorizeActor(
  input: Readonly<{ permission: string; scope: string }>,
  dependencies: Readonly<{
    authenticationProvider: AuthenticationProvider;
    unitOfWork: IdentityUnitOfWork;
    accessPolicyProvider: AccessPolicyProvider;
  }>,
) {
  const actor = await resolveAuthenticatedActor(dependencies);
  if (!actor) {
    throw new ApplicationError(
      applicationErrorCodes.unauthenticated,
      "Authentication is required.",
    );
  }

  const decision = await dependencies.accessPolicyProvider.evaluate({
    userId: actor.userId,
    permission: input.permission,
    scope: input.scope,
  });
  if (!decision.allowed) {
    throw new ApplicationError(
      applicationErrorCodes.forbidden,
      "The actor is not authorized for this operation.",
    );
  }

  return actor;
}
