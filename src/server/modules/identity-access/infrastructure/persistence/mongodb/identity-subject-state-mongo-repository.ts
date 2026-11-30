import type { ClientSession, Db, Document } from "mongodb";
import type { AuthenticationProviderId } from "../../../domain/auth-identity/auth-identity";
import type { IdentitySubjectStateRepository } from "../../../ports/identity-subject-state-repository";

export const identitySubjectStatesCollection = "vc_identity_subject_states";

type IdentitySubjectStateDocument = Document & {
  provider: AuthenticationProviderId;
  subjectId: string;
  deletedAt: Date | null;
  revision: number;
};

export class IdentitySubjectStateMongoRepository
  implements IdentitySubjectStateRepository
{
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async isDeleted(provider: AuthenticationProviderId, subjectId: string) {
    const state = await this.collection().findOne(
      { provider, subjectId, deletedAt: { $type: "date" } },
      { session: this.session },
    );
    return state !== null;
  }

  async ensureActive(provider: AuthenticationProviderId, subjectId: string) {
    try {
      await this.collection().updateOne(
        { provider, subjectId, deletedAt: null },
        {
          $setOnInsert: { provider, subjectId, deletedAt: null },
          $inc: { revision: 1 },
        },
        { upsert: true, session: this.session },
      );
      return true;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const currentState = await this.collection().findOne(
          { provider, subjectId },
          { projection: { deletedAt: 1 }, session: this.session },
        );
        return !(currentState?.deletedAt instanceof Date);
      }
      throw error;
    }
  }

  async markDeleted(
    provider: AuthenticationProviderId,
    subjectId: string,
    deletedAt: Date,
  ) {
    await this.collection().updateOne(
      { provider, subjectId },
      {
        $set: { deletedAt },
        $setOnInsert: { provider, subjectId },
        $inc: { revision: 1 },
      },
      { upsert: true, session: this.session },
    );
  }

  private collection() {
    return this.database.collection<IdentitySubjectStateDocument>(
      identitySubjectStatesCollection,
    );
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
