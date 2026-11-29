import type { NextRequest } from "next/server";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { handleClerkWebhook } from "@/server/infrastructure/integrations/clerk/clerk-webhook-handler";
import {
  ClerkWebhookConfigurationError,
  verifyClerkWebhook,
} from "@/server/infrastructure/integrations/clerk/clerk-webhook-verifier";

export async function POST(request: NextRequest) {
  let verifiedWebhook: Awaited<ReturnType<typeof verifyClerkWebhook>>;
  try {
    verifiedWebhook = await verifyClerkWebhook(request);
  } catch (error) {
    if (error instanceof ClerkWebhookConfigurationError) {
      return Response.json(
        { error: "Webhook signing is not configured." },
        { status: 503 },
      );
    }
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 400 },
    );
  }

  try {
    const runtimeServices = await getIdentityAccessRuntime();
    const result = await handleClerkWebhook(
      verifiedWebhook.event,
      verifiedWebhook.eventId,
      {
        unitOfWork: runtimeServices.unitOfWork,
        receipts: runtimeServices.webhookReceipts,
      },
    );
    return Response.json({ received: true, result }, { status: 200 });
  } catch {
    return Response.json(
      { error: "Webhook processing failed." },
      { status: 500 },
    );
  }
}
