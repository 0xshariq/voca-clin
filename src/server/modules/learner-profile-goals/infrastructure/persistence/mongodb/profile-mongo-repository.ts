import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import type { Personalization } from "@/shared/schemas/learner-profile-goals/profile-update";
import { createUserPreferences } from "../../../domain/preferences/user-preferences";
import {
  createLearnerProfile,
  type LearnerProfile,
} from "../../../domain/profile/profile";
import type { ProfileRepository } from "../../../ports/profile-repository";

export const learnerProfilesCollectionName = "learner_profiles";

type ProfileDocument = Document & {
  _id: ObjectId;
  userId: string;
  displayName: string;
  personalization?: Personalization;
  preferences: {
    interfaceLanguage: string;
    updatedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
};

export class ProfileMongoRepository implements ProfileRepository {
  private readonly collection: Collection<ProfileDocument>;

  constructor(database: Db) {
    this.collection = database.collection<ProfileDocument>(
      learnerProfilesCollectionName,
    );
  }

  async getOrCreate(input: {
    userId: string;
    initialDisplayName: string;
    at: Date;
  }): Promise<LearnerProfile> {
    await requireUniqueProfileOwnershipIndex(this.collection);

    let document: ProfileDocument | null = null;
    try {
      document = await this.collection.findOneAndUpdate(
        { userId: input.userId },
        {
          $setOnInsert: {
            _id: new ObjectId(),
            userId: input.userId,
            displayName: input.initialDisplayName.trim().slice(0, 100),
            preferences: {
              interfaceLanguage: "en",
              updatedAt: input.at,
            },
            createdAt: input.at,
            updatedAt: input.at,
          },
        },
        { upsert: true, returnDocument: "after" },
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }
    }

    if (!document) {
      document = await this.collection.findOne({ userId: input.userId });
    }
    if (!document) {
      throw new Error("The profile could not be created or retrieved.");
    }

    return toLearnerProfile(document);
  }

  async updateDisplayName(input: {
    userId: string;
    displayName: string;
    personalization?: Personalization;
    at: Date;
  }): Promise<LearnerProfile> {
    const result = await this.collection.updateOne(
      { userId: input.userId },
      {
        $set: {
          displayName: input.displayName,
          ...(input.personalization && {
            personalization: input.personalization,
          }),
          updatedAt: input.at,
        },
      },
    );
    if (result.matchedCount !== 1) {
      throw new Error("The learner profile does not exist.");
    }

    const document = await this.collection.findOne({ userId: input.userId });
    if (!document) {
      throw new Error("The updated learner profile could not be retrieved.");
    }

    return toLearnerProfile(document);
  }
}

async function requireUniqueProfileOwnershipIndex(
  collection: Collection<ProfileDocument>,
): Promise<void> {
  try {
    const indexes = await collection.listIndexes().toArray();
    const ownershipIndexExists = indexes.some(
      (index) =>
        index.name === "unique_profile_user" &&
        index.unique === true &&
        index.key.userId === 1,
    );
    if (ownershipIndexExists) {
      return;
    }
  } catch (error) {
    if (!isNamespaceNotFoundError(error)) {
      throw error;
    }
  }

  throw new Error(
    "Profile access requires the unique_profile_user index; apply the Phase 5 migration first.",
  );
}

function isNamespaceNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 26
  );
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function toLearnerProfile(document: ProfileDocument): LearnerProfile {
  return createLearnerProfile({
    userId: document.userId,
    displayName: document.displayName,
    ...(document.personalization && {
      personalization: document.personalization,
    }),
    preferences: createUserPreferences({
      interfaceLanguage: document.preferences?.interfaceLanguage ?? "en",
      updatedAt: document.preferences?.updatedAt ?? document.updatedAt,
    }),
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}
