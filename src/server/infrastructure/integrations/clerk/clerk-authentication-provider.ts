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

    // Clerk reports the factor-verification age as [firstFactorAgeMinutes,
    // secondFactorAgeMinutes]; -1 means the factor has not been verified.
    const factorVerificationAge = session.sessionClaims.fva;
    const secondFactorAgeMinutes =
      Array.isArray(factorVerificationAge) &&
      typeof factorVerificationAge[1] === "number" &&
      factorVerificationAge[1] >= 0
        ? factorVerificationAge[1]
        : undefined;
    const secondFactorVerified = secondFactorAgeMinutes !== undefined;

    const issuedAt = session.sessionClaims.iat;
    const sessionStartedAt =
      typeof issuedAt === "number" && Number.isFinite(issuedAt)
        ? new Date(issuedAt * 1000)
        : undefined;

    const identity: {
      -readonly [K in keyof VerifiedProviderIdentity]: VerifiedProviderIdentity[K];
    } = {
      provider: "clerk",
      subjectId: session.userId,
      secondFactorVerified,
    };
    if (secondFactorAgeMinutes !== undefined) {
      identity.secondFactorVerifiedAgeMinutes = secondFactorAgeMinutes;
    }
    if (session.sessionId) {
      identity.sessionId = session.sessionId;
    }
    if (sessionStartedAt && !Number.isNaN(sessionStartedAt.getTime())) {
      identity.sessionStartedAt = sessionStartedAt;
    }
    return identity;
  }
}
