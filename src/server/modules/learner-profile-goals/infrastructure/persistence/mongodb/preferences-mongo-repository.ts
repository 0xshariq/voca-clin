import type { Collection, Db, Document, ObjectId } from "mongodb";
import {
  createUserPreferences,
  type InterfaceLanguage,
  type UserPreferences,
} from "../../../domain/preferences/user-preferences";
import type { PreferencesRepository } from "../../../ports/preferences-repository";
import { learnerProfilesCollectionName } from "./profile-mongo-repository";

type ProfilePreferencesDocument = Document & {
  _id: ObjectId;
  userId: string;
  preferences?: {
    interfaceLanguage?: string;
    updatedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
};

export class PreferencesMongoRepository implements PreferencesRepository {
  private readonly collection: Collection<ProfilePreferencesDocument>;

  constructor(database: Db) {
    this.collection = database.collection<ProfilePreferencesDocument>(
      learnerProfilesCollectionName,
    );
  }

  async getForUser(userId: string): Promise<UserPreferences> {
    const document = await this.collection.findOne({ userId });
    if (!document) {
      throw new Error(
        "A profile must be created before its preferences are read.",
      );
    }

    return createUserPreferences({
      interfaceLanguage: document.preferences?.interfaceLanguage ?? "en",
      updatedAt: document.preferences?.updatedAt ?? document.updatedAt,
    });
  }

  async updateForUser(input: {
    userId: string;
    interfaceLanguage: InterfaceLanguage;
    at: Date;
  }): Promise<UserPreferences> {
    const result = await this.collection.updateOne(
      { userId: input.userId },
      {
        $set: {
          "preferences.interfaceLanguage": input.interfaceLanguage,
          "preferences.updatedAt": input.at,
          updatedAt: input.at,
        },
      },
    );
    if (result.matchedCount !== 1) {
      throw new Error(
        "A profile must be created before preferences are updated.",
      );
    }

    return createUserPreferences({
      interfaceLanguage: input.interfaceLanguage,
      updatedAt: input.at,
    });
  }
}
