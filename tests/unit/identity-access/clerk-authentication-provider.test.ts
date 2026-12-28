import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());

vi.mock("@clerk/nextjs/server", () => ({ auth }));

import { ClerkAuthenticationProvider } from "@/server/infrastructure/integrations/clerk/clerk-authentication-provider";

describe("ClerkAuthenticationProvider", () => {
  it("marks a session as MFA-verified when Clerk reports a second factor", async () => {
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionClaims: { fva: [0, 2] },
    });

    await expect(
      new ClerkAuthenticationProvider().getCurrentIdentity(),
    ).resolves.toEqual({
      provider: "clerk",
      subjectId: "clerk_user_1",
      secondFactorVerified: true,
      secondFactorVerifiedAgeMinutes: 2,
    });
  });

  it("fails closed when Clerk reports no second-factor verification", async () => {
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionClaims: { fva: [0, -1] },
    });

    await expect(
      new ClerkAuthenticationProvider().getCurrentIdentity(),
    ).resolves.toEqual({
      provider: "clerk",
      subjectId: "clerk_user_1",
      secondFactorVerified: false,
    });
  });
});
