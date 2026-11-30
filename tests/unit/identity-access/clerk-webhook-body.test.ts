import { describe, expect, it } from "vitest";
import {
  CLERK_WEBHOOK_MAX_BODY_BYTES,
  ClerkWebhookBodyInvalidError,
  ClerkWebhookBodyTooLargeError,
  readClerkWebhookBody,
} from "@/server/infrastructure/integrations/clerk/clerk-webhook-protection";

function requestWithBody(body: Uint8Array, headers?: HeadersInit) {
  return new Request("https://example.test/api/v1/webhooks/clerk", {
    method: "POST",
    headers,
    body: Buffer.from(body),
  });
}

describe("Clerk webhook request body protection", () => {
  it("reads a body that is exactly at the configured limit", async () => {
    const body = new Uint8Array(CLERK_WEBHOOK_MAX_BODY_BYTES).fill(1);

    await expect(
      readClerkWebhookBody(requestWithBody(body)),
    ).resolves.toHaveLength(CLERK_WEBHOOK_MAX_BODY_BYTES);
  });

  it("rejects an oversized body even when Content-Length is missing", async () => {
    const body = new Uint8Array(CLERK_WEBHOOK_MAX_BODY_BYTES + 1).fill(1);

    await expect(
      readClerkWebhookBody(requestWithBody(body)),
    ).rejects.toBeInstanceOf(ClerkWebhookBodyTooLargeError);
  });

  it("rejects an oversized declared body without reading it", async () => {
    const request = new Request("https://example.test/api/v1/webhooks/clerk", {
      method: "POST",
      headers: {
        "content-length": String(CLERK_WEBHOOK_MAX_BODY_BYTES + 1),
      },
      body: "small body",
    });

    await expect(readClerkWebhookBody(request)).rejects.toBeInstanceOf(
      ClerkWebhookBodyTooLargeError,
    );
  });

  it("rejects malformed Content-Length values", async () => {
    const request = new Request("https://example.test/api/v1/webhooks/clerk", {
      method: "POST",
      headers: { "content-length": "not-a-number" },
      body: "small body",
    });

    await expect(readClerkWebhookBody(request)).rejects.toBeInstanceOf(
      ClerkWebhookBodyInvalidError,
    );
  });
});
