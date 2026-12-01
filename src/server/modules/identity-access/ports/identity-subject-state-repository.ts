import type { AuthenticationProviderId } from "../domain/auth-identity/auth-identity";

export interface IdentitySubjectStateRepository {
  isDeleted(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<boolean>;
  ensureActive(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<boolean>;
  markDeleted(
    provider: AuthenticationProviderId,
    subjectId: string,
    deletedAt: Date,
  ): Promise<void>;
}
