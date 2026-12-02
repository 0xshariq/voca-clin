import { describe, expect, it } from "vitest";
import { isConsentActive } from "@/server/modules/learner-profile-goals/application/consent/has-active-consent";
import { recordConsent } from "@/server/modules/learner-profile-goals/application/consent/record-consent";
import type { ConsentRecord } from "@/server/modules/learner-profile-goals/domain/consent/consent-record";
import type { ApprovedConsentPurposeReader } from "@/server/modules/learner-profile-goals/ports/consent-purpose-reader";
import type { ConsentRepository } from "@/server/modules/learner-profile-goals/ports/consent-repository";

function createConsentStore(): ConsentRepository {
  const records: ConsentRecord[] = [];
  return {
    async append(record) {
      const saved = { ...record, id: `consent-${records.length + 1}` };
      records.push(saved);
      return saved;
    },
    async getHistoryForUser(userId) {
      return records.filter((record) => record.userId === userId);
    },
    async getLatestForPurpose(userId, purposeId, dataCategoryId) {
      return (
        [...records]
          .reverse()
          .find(
            (record) =>
              record.userId === userId &&
              record.purposeId === purposeId &&
              record.dataCategoryId === dataCategoryId,
          ) ?? null
      );
    },
  };
}

const purposeReader: ApprovedConsentPurposeReader = {
  async findActiveById(purposeId) {
    if (purposeId !== "test-purpose-1") return null;
    return {
      id: purposeId,
      noticeVersion: "test-notice-v1",
      dataCategoryIds: ["test-category-1"],
    };
  },
};

describe("purpose-specific consent operations", () => {
  it("appends a grant and a withdrawal without overwriting history", async () => {
    const consents = createConsentStore();
    const purpose = {
      userId: "user-a",
      purposeId: "test-purpose-1",
      dataCategoryId: "test-category-1",
    };

    await recordConsent(
      { ...purpose, decision: "granted" },
      { consents, purposes: purposeReader },
    );
    expect(
      await isConsentActive(
        {
          userId: purpose.userId,
          purposeId: purpose.purposeId,
          dataCategoryId: purpose.dataCategoryId,
        },
        { consents },
      ),
    ).toBe(true);

    await recordConsent(
      { ...purpose, decision: "withdrawn" },
      { consents, purposes: purposeReader },
    );
    expect(await consents.getHistoryForUser("user-a")).toHaveLength(2);
    expect(
      await isConsentActive(
        {
          userId: purpose.userId,
          purposeId: purpose.purposeId,
          dataCategoryId: purpose.dataCategoryId,
        },
        { consents },
      ),
    ).toBe(false);
  });

  it("does not write consent when the purpose or data category is not approved", async () => {
    const consents = createConsentStore();
    const base = {
      userId: "user-a",
      purposeId: "test-purpose-1",
      dataCategoryId: "test-category-1",
      decision: "granted" as const,
    };

    await expect(
      recordConsent(
        { ...base, purposeId: "unapproved-purpose" },
        { consents, purposes: purposeReader },
      ),
    ).rejects.toThrow("active, approved purpose");
    await expect(
      recordConsent(
        { ...base, dataCategoryId: "unapproved-category" },
        { consents, purposes: purposeReader },
      ),
    ).rejects.toThrow("active, approved purpose");
    await expect(consents.getHistoryForUser("user-a")).resolves.toEqual([]);
  });

  it("refuses withdrawal when the user has no active grant", async () => {
    await expect(
      recordConsent(
        {
          userId: "user-a",
          purposeId: "purpose-a",
          dataCategoryId: "category-a",
          decision: "withdrawn",
        },
        { consents: createConsentStore(), purposes: purposeReader },
      ),
    ).rejects.toThrow("no active consent to withdraw");
  });
});
