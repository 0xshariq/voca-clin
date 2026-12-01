import { describe, expect, it } from "vitest";
import { authenticationSecurityPolicy } from "@/server/modules/identity-access/domain/authentication-security-policy";

describe("authenticationSecurityPolicy", () => {
  it("keeps approved session limits in one policy object", () => {
    expect(authenticationSecurityPolicy.sessionLimits).toEqual({
      learner: {
        inactivityTimeoutMs: 30 * 60 * 1000,
        absoluteLifetimeMs: 30 * 24 * 60 * 60 * 1000,
      },
      staff: {
        inactivityTimeoutMs: 15 * 60 * 1000,
        absoluteLifetimeMs: 12 * 60 * 60 * 1000,
      },
    });
  });

  it("requires MFA for staff", () => {
    expect(authenticationSecurityPolicy.staffMfaRequired).toBe(true);
  });
});
