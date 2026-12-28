import type { ClientSession, Db, Document } from "mongodb";
import {
  type AuthenticationProviderId,
  type AuthIdentity,
  createAuthIdentity,
} from "../../../domain/auth-identity/auth-identity";
import { IdentityMappingConflictError } from "../../../domain/errors/identity-error";
import type { AuthIdentityRepository } from "../../../ports/auth-identity-repository";

export const authIdentitiesCollection = "vc_auth_identities";

type AuthIdentityDocument = Document & {
  _id: string;
  provider: AuthenticationProviderId;
  subjectId: string;
  userId: string;
  createdAt: Date;
};

export class AuthIdentityMongoRepository implements AuthIdentityRepository {
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async findByProviderSubject(
    provider: AuthenticationProviderId,
    subjectId: string,
  ): Promise<AuthIdentity | null> {
    const document = await this.collection().findOne(
      { provider, subjectId },
      { session: this.session },
    );
    return document ? fromDocument(document) : null;
  }

  async findByUserId(userId: string): Promise<AuthIdentity | null> {
    const document = await this.collection().findOne(
      { userId },
      { session: this.session },
    );
    return document ? fromDocument(document) : null;
  }

  async create(identity: AuthIdentity): Promise<void> {
    try {
      await this.collection().insertOne(
        {
          _id: identity.id,
          provider: identity.provider,
          subjectId: identity.subjectId,
          userId: identity.userId,
          createdAt: identity.createdAt,
        },
        { session: this.session },
      );
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new IdentityMappingConflictError();
      }
      throw error;
    }
  }

  private collection() {
    return this.database.collection<AuthIdentityDocument>(
      authIdentitiesCollection,
    );
  }
}

function fromDocument(document: AuthIdentityDocument): AuthIdentity {
  return createAuthIdentity({
    id: document._id,
    provider: document.provider,
    subjectId: document.subjectId,
    userId: document.userId,
    createdAt: document.createdAt,
  });
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
