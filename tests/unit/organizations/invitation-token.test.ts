import { describe, expect, it } from "vitest";
import {
  createInvitationToken,
  digestInvitationToken,
} from "@/server/modules/organizations/infrastructure/security/invitation-token";

describe("organization invitation token storage", () => {
  it("generates an unpersisted secret and a deterministic digest", () => {
    const first = createInvitationToken();
    const second = createInvitationToken();
    expect(first.token).not.toBe(first.digest);
    expect(first.digest).toBe(digestInvitationToken(first.token));
    expect(first.token).not.toBe(second.token);
    expect(first.digest).not.toMatch(new RegExp(first.token));
  });
});
