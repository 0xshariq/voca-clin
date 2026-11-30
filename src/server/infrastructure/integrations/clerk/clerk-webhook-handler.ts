import "server-only";

import type { WebhookEvent } from "@clerk/nextjs/webhooks";
import { IdentitySubjectDeletedError } from "@/server/modules/identity-access";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import type { ClerkWebhookReceiptRepository } from "@/server/modules/identity-access/ports/clerk-webhook-receipt-repository";
import type { IdentityUnitOfWork } from "@/server/modules/identity-access/ports/identity-unit-of-work";

export async function handleClerkWebhook(
  event: WebhookEvent,
  eventId: string,
  dependencies: Readonly<{
    unitOfWork: IdentityUnitOfWork;
    receipts: ClerkWebhookReceiptRepository;
    now?: () => Date;
  }>,
): Promise<"processed" | "duplicate"> {
  if (await dependencies.receipts.hasProcessed(eventId)) {
    return "duplicate";
  }

  if (event.type === "user.created" || event.type === "user.updated") {
    const subjectId = getSubjectId(event.data.id);
    try {
      await ensureInternalUser(
        { provider: "clerk", subjectId },
        { unitOfWork: dependencies.unitOfWork, now: dependencies.now },
      );
    } catch (error) {
      if (!(error instanceof IdentitySubjectDeletedError)) {
        throw error;
      }
    }
  } else if (event.type === "user.deleted") {
    await dependencies.unitOfWork.deactivateByIdentity(
      "clerk",
      getSubjectId(event.data.id),
      dependencies.now?.() ?? new Date(),
    );
  }

  await dependencies.receipts.record({
    eventId,
    eventType: event.type,
    processedAt: dependencies.now?.() ?? new Date(),
  });
  return "processed";
}

function getSubjectId(subjectId: string | undefined): string {
  if (!subjectId?.trim()) {
    throw new Error("Verified Clerk event is missing its user identifier.");
  }
  return subjectId;
}
