import type { AuthenticationProviderId } from "../domain/auth-identity/auth-identity";
import type { AuthIdentityRepository } from "./auth-identity-repository";
import type { IdentitySubjectStateRepository } from "./identity-subject-state-repository";
import type { UserRepository } from "./user-repository";

export type IdentityRepositories = Readonly<{
  users: UserRepository;
  identities: AuthIdentityRepository;
  subjectStates: IdentitySubjectStateRepository;
}>;

export interface IdentityUnitOfWork {
  findIdentity(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<string | null>;
  findUser(
    userId: string,
  ): Promise<import("../domain/user/user").InternalUser | null>;
  isIdentityDeleted(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<boolean>;
  deactivateByIdentity(
    provider: AuthenticationProviderId,
    subjectId: string,
    at: Date,
  ): Promise<void>;
  transact<T>(
    work: (repositories: IdentityRepositories) => Promise<T>,
  ): Promise<T>;
}
