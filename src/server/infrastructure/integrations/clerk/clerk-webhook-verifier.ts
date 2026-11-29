import "server-only";

import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";

export class ClerkWebhookConfigurationError extends Error {
  constructor() {
    super("Clerk webhook signing secret is not configured.");
    this.name = "ClerkWebhookConfigurationError";
  }
}

export async function verifyClerkWebhook(request: NextRequest) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) {
    throw new ClerkWebhookConfigurationError();
  }

  const event = await verifyWebhook(request, { signingSecret });
  const eventId = request.headers.get("svix-id");
  if (!eventId) {
    throw new Error("Verified Clerk webhook is missing its event identifier.");
  }
  return { event, eventId };
}
