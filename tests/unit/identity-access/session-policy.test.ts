import { describe, expect, it } from "vitest";
import { authenticationSecurityPolicy } from "@/server/modules/identity-access/domain/authentication-security-policy";
import {
  evaluateSession,
  hasFreshSensitiveReauthentication,
  isMeaningfulActivity,
} from "@/server/modules/identity-access/domain/session-policy";

const minute = 60 * 1000;

describe("Phase 14A session policy", () => {
  it("keeps the approved warning lead times", () => {
    expect(authenticationSecurityPolicy.sessionWarningLeadMs).toEqual({
      staff: { inactivity: 2 * minute, absolute: 15 * minute },
      learner: { inactivity: 5 * minute, absolute: 24 * 60 * minute },
    });
    expect(authenticationSecurityPolicy.sensitiveReauthenticationWindowMs).toBe(
      5 * minute,
    );
  });

  it("warns before the staff inactivity limit and expires at it", () => {
    const startedAt = new Date("2026-12-28T10:00:00.000Z");
    const active = evaluateSession({
      subject: "staff",
      startedAt,
      lastMeaningfulActivityAt: startedAt,
      now: new Date(startedAt.getTime() + 12 * minute),
    });
    expect(active.status).toBe("active");

    const warning = evaluateSession({
      subject: "staff",
      startedAt,
      lastMeaningfulActivityAt: startedAt,
      now: new Date(startedAt.getTime() + 13.5 * minute),
    });
    expect(warning.status).toBe("warning");

    const expired = evaluateSession({
      subject: "staff",
      startedAt,
      lastMeaningfulActivityAt: startedAt,
      now: new Date(startedAt.getTime() + 15 * minute),
    });
    expect(expired.status).toBe("expired");
    expect(expired.reason).toBe("inactivity");
  });

  it("never lets meaningful activity extend the absolute session lifetime", () => {
    const startedAt = new Date("2026-12-28T10:00:00.000Z");
    const absoluteExpiry = new Date(startedAt.getTime() + 12 * 60 * minute);
    const result = evaluateSession({
      subject: "staff",
      startedAt,
      lastMeaningfulActivityAt: absoluteExpiry,
      now: absoluteExpiry,
    });
    expect(result.status).toBe("expired");
    expect(result.reason).toBe("absolute");
    expect(result.expiresAt.toISOString()).toBe(absoluteExpiry.toISOString());
  });

  it("applies learner limits with 24-hour absolute warning", () => {
    const startedAt = new Date("2026-01-01T00:00:00.000Z");
    const absoluteExpiry = new Date(
      startedAt.getTime() + 30 * 24 * 60 * minute,
    );
    // Activity ten minutes before the absolute limit means the absolute
    // lifetime governs and the 24-hour warning is already active.
    const justBeforeExpiry = new Date(absoluteExpiry.getTime() - 10 * minute);
    const warning = evaluateSession({
      subject: "learner",
      startedAt,
      lastMeaningfulActivityAt: justBeforeExpiry,
      now: justBeforeExpiry,
    });
    expect(warning.status).toBe("warning");
    const expired = evaluateSession({
      subject: "learner",
      startedAt,
      lastMeaningfulActivityAt: absoluteExpiry,
      now: absoluteExpiry,
    });
    expect(expired.status).toBe("expired");
    expect(expired.reason).toBe("absolute");
  });

  it("requires fresh verified MFA for sensitive operations and fails closed", () => {
    expect(
      hasFreshSensitiveReauthentication({
        secondFactorVerified: true,
        secondFactorVerifiedAgeMinutes: 3,
      }),
    ).toBe(true);
    expect(
      hasFreshSensitiveReauthentication({
        secondFactorVerified: true,
        secondFactorVerifiedAgeMinutes: 6,
      }),
    ).toBe(false);
    expect(
      hasFreshSensitiveReauthentication({
        secondFactorVerified: false,
        secondFactorVerifiedAgeMinutes: 0,
      }),
    ).toBe(false);
    expect(
      hasFreshSensitiveReauthentication({ secondFactorVerified: true }),
    ).toBe(false);
  });

  it("treats only user-initiated activity as meaningful", () => {
    expect(isMeaningfulActivity("form-submission")).toBe(true);
    expect(isMeaningfulActivity("exam-answer-change")).toBe(true);
    for (const nonMeaningful of [
      "notification-poll",
      "background-refresh",
      "heartbeat",
      "static-asset",
      "automatic-request",
    ]) {
      expect(isMeaningfulActivity(nonMeaningful)).toBe(false);
    }
  });
});
