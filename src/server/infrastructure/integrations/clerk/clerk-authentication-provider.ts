import "server-only";

import { auth } from "@clerk/nextjs/server";
import type {
  AuthenticationProvider,
  VerifiedProviderIdentity,
} from "@/server/modules/identity-access/ports/authentication-provider";

export class ClerkAuthenticationProvider implements AuthenticationProvider {
  async getCurrentIdentity(): Promise<VerifiedProviderIdentity | null> {
    const session = await auth();
    if (!session.userId) {
      return null;
    }

    const factorVerificationAge = session.sessionClaims.fva;
    const secondFactorVerified =
      Array.isArray(factorVerificationAge) &&
      typeof factorVerificationAge[1] === "number" &&
      factorVerificationAge[1] >= 0;

    return {
      provider: "clerk",
      subjectId: session.userId,
      secondFactorVerified,
    };
  }
}
