import { describe, expect, it } from "vitest";
import { profileUpdateSchema } from "@/shared/schemas/learner-profile-goals/profile-update";

describe("profile update boundary schema", () => {
  it("trims and accepts a bounded display name", () => {
    expect(
      profileUpdateSchema.parse({ displayName: "  Taylor Reed  " }),
    ).toEqual({
      displayName: "Taylor Reed",
    });
  });

  it("rejects empty, overlong, and non-text values", () => {
    expect(profileUpdateSchema.safeParse({ displayName: " " }).success).toBe(
      false,
    );
    expect(
      profileUpdateSchema.safeParse({ displayName: "n".repeat(101) }).success,
    ).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ displayName: new File([], "x") }).success,
    ).toBe(false);
  });
});
