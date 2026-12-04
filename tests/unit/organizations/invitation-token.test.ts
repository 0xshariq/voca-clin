import { describe, expect, it } from "vitest";
import {
  createInvitationToken,
  digestInvitationToken,
} from "@/server/modules/organizations/infrastructure/security/invitation-token";

describe("organization invitation token storage", () => {
  it("matches a fixed SHA-256 digest vector", () => {
    expect(digestInvitationToken("voca-clin-invitation-test-vector")).toBe(
      "8d43267f817b0dd9c2a09f5fa056b3afaa24f08f47c8fad6b921da2180b2d5f4",
    );
  });

  it("generates an unpersisted secret and a deterministic digest", () => {
    const first = createInvitationToken();
    const second = createInvitationToken();
    expect(first.token).not.toBe(first.digest);
    expect(first.digest).toBe(digestInvitationToken(first.token));
    expect(first.token).not.toBe(second.token);
    expect(first.digest).not.toMatch(new RegExp(first.token));
  });
});
