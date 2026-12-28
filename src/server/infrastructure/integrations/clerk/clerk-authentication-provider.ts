import "server-only";

import { auth, clerkClient } from "@clerk/nextjs/server";
import type {
  AuthenticationProvider,
  VerifiedProviderIdentity,
} from "@/server/modules/identity-access/ports/authentication-provider";

// Clerk refreshes session tokens on a rolling basis and each refresh replaces
// the token's `iat`, so the token issued-at time cannot anchor a session's
// lifetime. The session record's creation time is fixed for the session, so it
// is resolved once per session and cached; the cache is bounded because Clerk
// creates one entry per session.
const sessionStartCache = new Map<string, Date>();
const sessionStartCacheLimit = 1000;

async function resolveSessionStartedAt(
  sessionId: string,
): Promise<Date | undefined> {
  const cached = sessionStartCache.get(sessionId);
  if (cached) {
    return cached;
  }
  try {
    const client = await clerkClient();
    const session = await client.sessions.getSession(sessionId);
    const startedAt = new Date(session.createdAt);
    if (Number.isNaN(startedAt.getTime())) {
      return undefined;
    }
    if (sessionStartCache.size >= sessionStartCacheLimit) {
      const oldest = sessionStartCache.keys().next().value;
      if (oldest !== undefined) {
        sessionStartCache.delete(oldest);
      }
    }
    sessionStartCache.set(sessionId, startedAt);
    return startedAt;
  } catch {
    return undefined;
  }
}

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
    // Factor age alone cannot distinguish an approved factor from SMS or email.
    const methods: unknown = Reflect.get(session.sessionClaims, "amr");
    const secondFactorVerified =
      secondFactorAgeMinutes !== undefined &&
      Array.isArray(methods) &&
      methods.some((method) => method === "totp" || method === "webauthn") &&
      !methods.some(
        (method) =>
          method === "sms" || method === "email_otp" || method === "phone_code",
      );

    const identity: {
      -readonly [K in keyof VerifiedProviderIdentity]: VerifiedProviderIdentity[K];
    } = {
      provider: "clerk",
      subjectId: session.userId,
      secondFactorVerified,
    };
    if (secondFactorVerified) {
      identity.secondFactorVerifiedAgeMinutes = secondFactorAgeMinutes;
    }
    if (session.sessionId) {
      identity.sessionId = session.sessionId;
      const sessionStartedAt = await resolveSessionStartedAt(session.sessionId);
      if (sessionStartedAt) {
        identity.sessionStartedAt = sessionStartedAt;
      }
    }
    return identity;
  }
}
