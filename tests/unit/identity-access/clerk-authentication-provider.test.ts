import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
const clerkClient = vi.hoisted(() => vi.fn());

vi.mock("@clerk/nextjs/server", () => ({ auth, clerkClient }));

import { ClerkAuthenticationProvider } from "@/server/infrastructure/integrations/clerk/clerk-authentication-provider";

beforeEach(() => {
  auth.mockReset();
  getSession.mockReset();
  clerkClient.mockReset().mockResolvedValue({ sessions: { getSession } });
});

describe("ClerkAuthenticationProvider", () => {
  it("marks a session as MFA-verified when Clerk reports a second factor", async () => {
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionClaims: { fva: [0, 2], amr: ["totp"] },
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

  it.each([
    undefined,
    ["sms"],
    ["email_otp"],
    ["totp", "sms"],
  ])("denies unproven or unsupported factor methods %s", async (amr) => {
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionClaims: { fva: [0, 2], amr },
    });
    expect(
      (await new ClerkAuthenticationProvider().getCurrentIdentity())
        ?.secondFactorVerified,
    ).toBe(false);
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

  it("anchors the session start to the Clerk session creation time, not the refreshed token iat", async () => {
    const sessionId = "sess_refreshed_token";
    getSession.mockResolvedValue({
      id: sessionId,
      createdAt: Date.parse("2026-12-28T03:00:00.000Z"),
    });
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionId,
      sessionClaims: {
        fva: [0, 0],
        iat: Math.floor(Date.parse("2026-12-28T11:55:00.000Z") / 1000),
      },
    });

    const first = await new ClerkAuthenticationProvider().getCurrentIdentity();
    expect(first?.sessionId).toBe(sessionId);
    expect(first?.sessionStartedAt?.toISOString()).toBe(
      "2026-12-28T03:00:00.000Z",
    );

    // A later token refresh updates iat but must not move the deadline.
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionId,
      sessionClaims: {
        fva: [0, 0],
        iat: Math.floor(Date.parse("2026-12-28T11:59:00.000Z") / 1000),
      },
    });
    const refreshed =
      await new ClerkAuthenticationProvider().getCurrentIdentity();
    expect(refreshed?.sessionStartedAt?.toISOString()).toBe(
      "2026-12-28T03:00:00.000Z",
    );
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it("does not fall back to the refreshable token iat when the session cannot be resolved", async () => {
    const sessionId = "sess_unresolvable";
    getSession.mockRejectedValue(new Error("Clerk unavailable"));
    auth.mockResolvedValue({
      userId: "clerk_user_1",
      sessionId,
      sessionClaims: {
        fva: [0, 0],
        iat: Math.floor(Date.parse("2026-12-28T11:55:00.000Z") / 1000),
      },
    });

    const identity =
      await new ClerkAuthenticationProvider().getCurrentIdentity();
    expect(identity?.sessionId).toBe(sessionId);
    expect(identity?.sessionStartedAt).toBeUndefined();
  });
});
