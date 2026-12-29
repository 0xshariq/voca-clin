import type { Personalization } from "@/shared/schemas/learner-profile-goals/profile-update";
import type { UserPreferences } from "../preferences/user-preferences";
import { createDefaultUserPreferences } from "../preferences/user-preferences";

export type LearnerProfile = Readonly<{
  userId: string;
  displayName: string;
  personalization?: Personalization;
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}>;

export class ProfileInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfileInvariantError";
  }
}

export function createLearnerProfile(
  input: Readonly<{
    userId: string;
    displayName?: string;
    personalization?: Personalization;
    preferences?: UserPreferences;
    createdAt?: Date;
    updatedAt?: Date;
  }>,
): LearnerProfile {
  const userId = input.userId.trim();
  const displayName = (input.displayName ?? "").trim();
  if (!userId) {
    throw new ProfileInvariantError(
      "A profile must belong to an internal user.",
    );
  }
  if (displayName.length > 100) {
    throw new ProfileInvariantError(
      "A profile name cannot exceed 100 characters.",
    );
  }

  const now = input.createdAt ?? new Date();
  return {
    userId,
    displayName,
    ...(input.personalization && { personalization: input.personalization }),
    preferences: input.preferences ?? createDefaultUserPreferences(now),
    createdAt: now,
    updatedAt: input.updatedAt ?? now,
  };
}

export function renameLearnerProfile(
  profile: LearnerProfile,
  displayName: string,
  updatedAt = new Date(),
): LearnerProfile {
  const normalizedName = displayName.trim();
  if (!normalizedName || normalizedName.length > 100) {
    throw new ProfileInvariantError(
      "A profile name must contain between 1 and 100 characters.",
    );
  }

  return { ...profile, displayName: normalizedName, updatedAt };
}
