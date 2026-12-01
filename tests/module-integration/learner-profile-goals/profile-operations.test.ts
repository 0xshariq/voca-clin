import { describe, expect, it } from "vitest";
import { getProfile } from "@/server/modules/learner-profile-goals/application/profile/get-profile";
import { updateProfile } from "@/server/modules/learner-profile-goals/application/profile/update-profile";
import {
  createLearnerProfile,
  type LearnerProfile,
} from "@/server/modules/learner-profile-goals/domain/profile/profile";
import type { ProfileRepository } from "@/server/modules/learner-profile-goals/ports/profile-repository";

function createInMemoryProfileRepository(): ProfileRepository {
  const profiles = new Map<string, LearnerProfile>();
  return {
    async getOrCreate(input) {
      const existing = profiles.get(input.userId);
      if (existing) return existing;
      const created = createLearnerProfile({
        userId: input.userId,
        displayName: input.initialDisplayName,
        createdAt: input.at,
      });
      profiles.set(input.userId, created);
      return created;
    },
    async updateDisplayName(input) {
      const existing = profiles.get(input.userId);
      if (!existing) throw new Error("profile missing");
      const updated = createLearnerProfile({
        ...existing,
        displayName: input.displayName,
        updatedAt: input.at,
      });
      profiles.set(input.userId, updated);
      return updated;
    },
  };
}

describe("learner profile operations", () => {
  it("creates one profile per internal user and scopes updates to the owner", async () => {
    const profiles = createInMemoryProfileRepository();
    const first = await getProfile(
      { userId: "user-a", initialDisplayName: "Alex" },
      { profiles },
    );
    const second = await getProfile(
      { userId: "user-b", initialDisplayName: "Jordan" },
      { profiles },
    );

    await updateProfile(
      { userId: "user-a", displayName: "Alex Rivera" },
      { profiles },
    );

    expect(first.userId).not.toBe(second.userId);
    expect(
      (
        await getProfile(
          { userId: "user-a", initialDisplayName: "ignored" },
          { profiles },
        )
      ).displayName,
    ).toBe("Alex Rivera");
    expect(
      (
        await getProfile(
          { userId: "user-b", initialDisplayName: "ignored" },
          { profiles },
        )
      ).displayName,
    ).toBe("Jordan");
  });
});
