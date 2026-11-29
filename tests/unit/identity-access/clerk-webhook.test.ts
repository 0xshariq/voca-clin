import type { WebhookEvent } from "@clerk/nextjs/webhooks";
import { describe, expect, it } from "vitest";
import { handleClerkWebhook } from "@/server/infrastructure/integrations/clerk/clerk-webhook-handler";
import { createInternalUser } from "@/server/modules/identity-access/domain/user/user";
import type { ClerkWebhookReceiptRepository } from "@/server/modules/identity-access/ports/clerk-webhook-receipt-repository";
import type { IdentityUnitOfWork } from "@/server/modules/identity-access/ports/identity-unit-of-work";

describe("Clerk webhook handling", () => {
  it("deduplicates verified delivery IDs", async () => {
    const processed = new Set<string>();
    const receipts: ClerkWebhookReceiptRepository = {
      hasProcessed: async (eventId) => processed.has(eventId),
      record: async (receipt) => {
        processed.add(receipt.eventId);
      },
    };
    const user = createInternalUser({
      id: "internal_user_1",
      status: "active",
      createdAt: new Date("2026-11-29T10:00:00.000Z"),
      updatedAt: new Date("2026-11-29T10:00:00.000Z"),
    });
    const unitOfWork = {
      findIdentity: async () => user.id,
      findUser: async () => user,
    } as unknown as IdentityUnitOfWork;
    const event = {
      type: "user.updated",
      data: { id: "clerk_user_1" },
    } as WebhookEvent;

    await expect(
      handleClerkWebhook(event, "evt_1", { unitOfWork, receipts }),
    ).resolves.toBe("processed");
    await expect(
      handleClerkWebhook(event, "evt_1", { unitOfWork, receipts }),
    ).resolves.toBe("duplicate");
  });
});
