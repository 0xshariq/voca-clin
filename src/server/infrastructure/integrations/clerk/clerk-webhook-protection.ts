import "server-only";

import { createHmac } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export const CLERK_WEBHOOK_MAX_BODY_BYTES = 64 * 1024;

export class ClerkWebhookBodyTooLargeError extends Error {
  constructor() {
    super("Clerk webhook body exceeds the configured limit.");
    this.name = "ClerkWebhookBodyTooLargeError";
  }
}

export class ClerkWebhookBodyInvalidError extends Error {
  constructor() {
    super("Clerk webhook body has an invalid content length.");
    this.name = "ClerkWebhookBodyInvalidError";
  }
}

export async function readClerkWebhookBody(request: Request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const normalizedLength = contentLength.trim();
    if (!/^\d+$/.test(normalizedLength)) {
      throw new ClerkWebhookBodyInvalidError();
    }
    if (Number(normalizedLength) > CLERK_WEBHOOK_MAX_BODY_BYTES) {
      throw new ClerkWebhookBodyTooLargeError();
    }
  }

  if (!request.body) {
    return new Uint8Array();
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    totalBytes += value.byteLength;
    if (totalBytes > CLERK_WEBHOOK_MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new ClerkWebhookBodyTooLargeError();
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

let rateLimiter: Ratelimit | undefined;

function getRateLimiter() {
  if (!rateLimiter) {
    const url =
      process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token =
      process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) {
      throw new Error("Upstash Redis REST credentials are not configured.");
    }

    rateLimiter = new Ratelimit({
      redis: new Redis({ url, token }),
      limiter: Ratelimit.slidingWindow(60, "1 m"),
      prefix: "voca-clin:clerk-webhook",
      analytics: false,
    });
  }
  return rateLimiter;
}

export async function checkClerkWebhookRateLimit() {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) {
    throw new Error("Clerk webhook signing secret is not configured.");
  }

  const sharedKey = createHmac("sha256", signingSecret)
    .update("verified-clerk-webhooks")
    .digest("hex");
  const result = await getRateLimiter().limit(sharedKey);
  if (result.reason === "timeout") {
    throw new Error("Clerk webhook rate-limit service timed out.");
  }

  return {
    success: result.success,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000),
    ),
    remaining: result.remaining,
  };
}
