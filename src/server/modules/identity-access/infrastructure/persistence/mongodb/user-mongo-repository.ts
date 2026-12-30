import type { ClientSession, Db, Document } from "mongodb";
import { IdentityInvariantError } from "../../../domain/errors/identity-error";
import {
  createInternalUser,
  type InternalUser,
} from "../../../domain/user/user";
import type { UserStatus } from "../../../domain/user/user-status";
import type { UserRepository } from "../../../ports/user-repository";

export const identityUsersCollection = "vc_identity_users";

type UserDocument = Document & {
  _id: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
};

export class UserMongoRepository implements UserRepository {
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  async findById(userId: string): Promise<InternalUser | null> {
    const document = await this.collection().findOne(
      { _id: userId },
      { session: this.session },
    );
    return document ? fromDocument(document) : null;
  }

  async create(user: InternalUser): Promise<void> {
    await this.collection().insertOne(
      {
        _id: user.id,
        status: user.status,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      { session: this.session },
    );
  }

  async applySuspension(userId: string, suspend: boolean, at: Date) {
    const result = await this.collection().updateOne(
      { _id: userId, status: suspend ? "active" : "suspended" },
      { $set: { status: suspend ? "suspended" : "active", updatedAt: at } },
      { session: this.session },
    );
    if (!result.modifiedCount) throw new Error("Account state changed.");
  }

  async updateStatus(
    userId: string,
    status: UserStatus,
    updatedAt: Date,
  ): Promise<InternalUser> {
    const result = await this.collection().updateOne(
      { _id: userId },
      { $set: { status, updatedAt } },
      { session: this.session },
    );
    if (result.matchedCount === 0) {
      throw new IdentityInvariantError(
        "Cannot update a missing internal user.",
      );
    }
    const user = await this.findById(userId);
    if (!user) {
      throw new IdentityInvariantError(
        "An updated internal user could not be read.",
      );
    }
    return user;
  }

  private collection() {
    return this.database.collection<UserDocument>(identityUsersCollection);
  }
}

function fromDocument(document: UserDocument): InternalUser {
  return createInternalUser({
    id: document._id,
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}
