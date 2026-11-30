import { NextRequest } from "next/server";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { handleClerkWebhook } from "@/server/infrastructure/integrations/clerk/clerk-webhook-handler";
import {
  ClerkWebhookBodyInvalidError,
  ClerkWebhookBodyTooLargeError,
  checkClerkWebhookRateLimit,
  readClerkWebhookBody,
} from "@/server/infrastructure/integrations/clerk/clerk-webhook-protection";
import {
  ClerkWebhookConfigurationError,
  verifyClerkWebhook,
} from "@/server/infrastructure/integrations/clerk/clerk-webhook-verifier";

export async function POST(request: NextRequest) {
  let rateLimit: Awaited<ReturnType<typeof checkClerkWebhookRateLimit>>;
  try {
    rateLimit = await checkClerkWebhookRateLimit(request);
  } catch {
    return Response.json(
      { error: "Webhook protection is unavailable." },
      { status: 503 },
    );
  }

  if (!rateLimit.success) {
    return Response.json(
      { error: "Too many webhook requests." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let body: Uint8Array;
  try {
    body = await readClerkWebhookBody(request);
  } catch (error) {
    if (error instanceof ClerkWebhookBodyTooLargeError) {
      return Response.json(
        { error: "Webhook body is too large." },
        { status: 413 },
      );
    }
    if (error instanceof ClerkWebhookBodyInvalidError) {
      return Response.json({ error: "Invalid webhook body." }, { status: 400 });
    }
    return Response.json({ error: "Invalid webhook body." }, { status: 400 });
  }

  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  const boundedRequest = new Request(request.url, {
    method: request.method,
    headers,
    body: body.byteLength > 0 ? Buffer.from(body) : null,
  });
  const verifiedRequest = new NextRequest(boundedRequest);

  let verifiedWebhook: Awaited<ReturnType<typeof verifyClerkWebhook>>;
  try {
    verifiedWebhook = await verifyClerkWebhook(verifiedRequest);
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
