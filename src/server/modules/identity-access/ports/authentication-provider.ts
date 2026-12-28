import type { AuthenticationProviderId } from "../domain/auth-identity/auth-identity";

export type VerifiedProviderIdentity = Readonly<{
  provider: AuthenticationProviderId;
  subjectId: string;
  secondFactorVerified?: boolean;
  secondFactorVerifiedAgeMinutes?: number;
  sessionId?: string;
  sessionStartedAt?: Date;
}>;

export interface AuthenticationProvider {
  getCurrentIdentity(): Promise<VerifiedProviderIdentity | null>;
}
