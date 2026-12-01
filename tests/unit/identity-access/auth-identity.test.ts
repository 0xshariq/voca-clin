import { describe, expect, it } from "vitest";
import { createAuthIdentity } from "@/server/modules/identity-access/domain/auth-identity/auth-identity";

describe("authentication identity", () => {
  it("normalizes a verified Clerk subject mapping", () => {
    const identity = createAuthIdentity({
      id: "identity_1",
      provider: "clerk",
      subjectId: "user_abc123",
      userId: "internal_123",
      createdAt: new Date("2026-11-29T10:00:00.000Z"),
    });

    expect(identity).toMatchObject({
      provider: "clerk",
      subjectId: "user_abc123",
      userId: "internal_123",
    });
    expect(Object.isFrozen(identity)).toBe(true);
  });

  it("rejects an empty external subject", () => {
    expect(() =>
      createAuthIdentity({
        id: "identity_1",
        provider: "clerk",
        subjectId: "  ",
        userId: "internal_123",
        createdAt: new Date("2026-11-29T10:00:00.000Z"),
      }),
    ).toThrow("subject IDs must be non-empty");
  });
});
