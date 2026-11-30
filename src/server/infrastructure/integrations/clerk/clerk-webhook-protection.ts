import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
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
    rateLimiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(60, "1 m"),
      prefix: "voca-clin:clerk-webhook",
      analytics: false,
    });
  }
  return rateLimiter;
}

function getClientIp(request: Request) {
  const forwardedIp =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for");
  const ip = forwardedIp?.split(",", 1)[0]?.trim();
  return ip && isIP(ip) ? ip : "unknown";
}

export async function checkClerkWebhookRateLimit(request: Request) {
  const signingSecret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!signingSecret) {
    throw new Error("Clerk webhook signing secret is not configured.");
  }

  const ipKey = createHmac("sha256", signingSecret)
    .update(getClientIp(request))
    .digest("hex");
  const result = await getRateLimiter().limit(ipKey);
  return {
    success: result.success,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000),
    ),
    remaining: result.remaining,
  };
}
