import type {
  AuthenticationProviderId,
  AuthIdentity,
} from "../domain/auth-identity/auth-identity";

export interface AuthIdentityRepository {
  findByProviderSubject(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<AuthIdentity | null>;
  findByUserId(userId: string): Promise<AuthIdentity | null>;
  create(identity: AuthIdentity): Promise<void>;
}
