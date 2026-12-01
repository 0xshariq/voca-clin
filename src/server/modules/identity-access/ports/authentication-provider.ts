import type { AuthenticationProviderId } from "../domain/auth-identity/auth-identity";

export type VerifiedProviderIdentity = Readonly<{
  provider: AuthenticationProviderId;
  subjectId: string;
  secondFactorVerified?: boolean;
}>;

export interface AuthenticationProvider {
  getCurrentIdentity(): Promise<VerifiedProviderIdentity | null>;
}
