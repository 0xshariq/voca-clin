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
