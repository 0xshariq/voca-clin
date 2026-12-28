import { expect, it, vi } from "vitest";
import { checkAiTaskPolicy } from "@/server/application/check-ai-task-policy";
import { sendEmail } from "@/server/infrastructure/integrations/email";

const policy = {
  purposeId: "purpose",
  dataCategoryId: "category",
  capability: "task",
};

it("stops before checking commercial access when consent is withdrawn", async () => {
  const findCurrentForUser = vi.fn();
  const result = await checkAiTaskPolicy("user", policy, {
    grants: { findCurrentForUser },
    consents: {
      append: vi.fn(),
      getHistoryForUser: vi.fn(),
      getLatestForPurpose: async () => ({
        ...policy,
        id: "record",
        userId: "user",
        decision: "withdrawn",
        noticeVersion: "1",
        recordedAt: new Date(),
      }),
    },
  });
  expect(result).toBe("consent-required");
  expect(findCurrentForUser).not.toHaveBeenCalled();
});

it("reports disabled delivery for invitations", async () => {
  expect(
    await sendEmail({
      recipient: "test@example.org",
      category: "invitation",
      deduplicationKey: "1",
    }),
  ).toBe("disabled");
});

it.each([
  false,
  true,
])("checks the current entitlement after consent (matching grant %s)", async (matching) => {
  const getLatestForPurpose = vi.fn(async () => ({
    ...policy,
    id: "record",
    userId: "user",
    decision: "granted" as const,
    noticeVersion: "1",
    recordedAt: new Date(),
  }));
  const findCurrentForUser = vi.fn(async () => [
    {
      id: "grant",
      subjectUserId: "user",
      source: { kind: "personal" as const, userId: "user" },
      capabilities: [matching ? policy.capability : "other"],
      startsAt: new Date(0),
      endsAt: null,
      revokedAt: null,
    },
  ]);
  expect(
    await checkAiTaskPolicy("user", policy, {
      grants: { findCurrentForUser },
      consents: {
        append: vi.fn(),
        getHistoryForUser: vi.fn(),
        getLatestForPurpose,
      },
    }),
  ).toBe(matching ? "processing-disabled" : "entitlement-required");
  expect(getLatestForPurpose).toHaveBeenCalledWith(
    "user",
    policy.purposeId,
    policy.dataCategoryId,
  );
  expect(findCurrentForUser).toHaveBeenCalledWith({
    userId: "user",
    at: expect.any(Date),
  });
});
