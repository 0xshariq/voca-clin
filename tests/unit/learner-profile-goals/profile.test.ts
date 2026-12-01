import { describe, expect, it } from "vitest";
import {
  createLearnerProfile,
  renameLearnerProfile,
} from "@/server/modules/learner-profile-goals/domain/profile/profile";

const createdAt = new Date("2026-12-01T10:00:00.000Z");

describe("learner profile", () => {
  it("creates a private profile with the approved English interface default", () => {
    const profile = createLearnerProfile({
      userId: "internal-user-1",
      displayName: "  Sam Learner  ",
      createdAt,
    });

    expect(profile.userId).toBe("internal-user-1");
    expect(profile.displayName).toBe("Sam Learner");
    expect(profile.preferences.interfaceLanguage).toBe("en");
    expect(profile.createdAt).toBe(createdAt);
  });

  it("rejects a missing owner and overlong initial names", () => {
    expect(() => createLearnerProfile({ userId: " " })).toThrow(
      "must belong to an internal user",
    );
    expect(() =>
      createLearnerProfile({ userId: "user-1", displayName: "x".repeat(101) }),
    ).toThrow("cannot exceed 100 characters");
  });

  it("renames only the supplied profile and trims the name", () => {
    const profile = createLearnerProfile({ userId: "user-1", createdAt });
    const updatedAt = new Date("2026-12-02T10:00:00.000Z");
    const renamed = renameLearnerProfile(profile, "  Alex  ", updatedAt);

    expect(renamed.displayName).toBe("Alex");
    expect(renamed.updatedAt).toBe(updatedAt);
    expect(profile.displayName).toBe("");
  });

  it("rejects an empty saved name", () => {
    const profile = createLearnerProfile({ userId: "user-1" });
    expect(() => renameLearnerProfile(profile, "   ")).toThrow(
      "must contain between 1 and 100 characters",
    );
  });
});
