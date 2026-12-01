import { describe, expect, it } from "vitest";
import {
  createConsentRecord,
  createWithdrawalRecord,
  hasActiveConsent,
} from "@/server/modules/learner-profile-goals/domain/consent/consent-record";

const grant = createConsentRecord({
  id: "consent-1",
  userId: "user-1",
  purposeId: "test-purpose-1",
  dataCategoryId: "test-category-1",
  decision: "granted",
  noticeVersion: "notice-v1",
  recordedAt: new Date("2026-12-01T10:00:00.000Z"),
});

describe("consent record history", () => {
  it("requires a real purpose, data category, and notice version", () => {
    expect(() => createConsentRecord({ ...grant, purposeId: " " })).toThrow(
      "require a user, purpose, data category, and notice version",
    );
  });

  it("withdraws only an active grant for the same purpose and category", () => {
    const withdrawal = createWithdrawalRecord({
      id: "consent-2",
      activeGrant: grant,
      recordedAt: new Date("2026-12-02T10:00:00.000Z"),
    });

    expect(withdrawal).toMatchObject({
      userId: grant.userId,
      purposeId: grant.purposeId,
      dataCategoryId: grant.dataCategoryId,
      decision: "withdrawn",
      noticeVersion: grant.noticeVersion,
    });
    expect(
      hasActiveConsent(
        [grant, withdrawal],
        grant.purposeId,
        grant.dataCategoryId,
      ),
    ).toBe(false);
  });

  it("prefers withdrawal when decisions have equal timestamps", () => {
    const withdrawal = createWithdrawalRecord({
      id: "consent-2",
      activeGrant: grant,
      recordedAt: grant.recordedAt,
    });

    expect(
      hasActiveConsent(
        [grant, withdrawal],
        grant.purposeId,
        grant.dataCategoryId,
      ),
    ).toBe(false);
  });

  it("allows withdrawal ordering to differ from host timestamps", () => {
    const withdrawal = createWithdrawalRecord({
      id: "consent-2",
      activeGrant: grant,
      recordedAt: new Date("2026-11-30T10:00:00.000Z"),
    });

    expect(withdrawal.decision).toBe("withdrawn");
  });

  it("defaults to no consent and rejects invalid withdrawals", () => {
    expect(hasActiveConsent([], grant.purposeId, grant.dataCategoryId)).toBe(
      false,
    );
    expect(() =>
      createWithdrawalRecord({
        id: "consent-2",
        activeGrant: null,
        recordedAt: new Date("2026-12-02T10:00:00.000Z"),
      }),
    ).toThrow("no active consent");
  });

  it("does not let another purpose or category grant processing", () => {
    const unrelated = createConsentRecord({
      ...grant,
      id: "consent-3",
      purposeId: "another-purpose",
    });
    expect(
      hasActiveConsent([unrelated], grant.purposeId, grant.dataCategoryId),
    ).toBe(false);
  });
});
