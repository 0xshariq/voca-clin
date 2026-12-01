import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const limit = vi.hoisted(() => vi.fn());

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = vi.fn(() => ({}));
    limit = limit;
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {},
}));

import { checkClerkWebhookRateLimit } from "@/server/infrastructure/integrations/clerk/clerk-webhook-protection";

const previousEnvironment = {
  signingSecret: process.env.CLERK_WEBHOOK_SIGNING_SECRET,
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
};

beforeEach(() => {
  process.env.CLERK_WEBHOOK_SIGNING_SECRET = "test-signing-secret";
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-redis-token";
  limit.mockReset();
});

afterEach(() => {
  if (previousEnvironment.signingSecret === undefined) {
    delete process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  } else {
    process.env.CLERK_WEBHOOK_SIGNING_SECRET =
      previousEnvironment.signingSecret;
  }
  if (previousEnvironment.url === undefined) {
    delete process.env.UPSTASH_REDIS_REST_URL;
  } else {
    process.env.UPSTASH_REDIS_REST_URL = previousEnvironment.url;
  }
  if (previousEnvironment.token === undefined) {
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  } else {
    process.env.UPSTASH_REDIS_REST_TOKEN = previousEnvironment.token;
  }
});

describe("Clerk webhook rate limiting", () => {
  it("fails closed when Upstash reports a timeout", async () => {
    limit.mockResolvedValue({
      success: true,
      reset: Date.now() + 60_000,
      remaining: 59,
      reason: "timeout",
    });

    await expect(checkClerkWebhookRateLimit()).rejects.toThrow(
      "Clerk webhook rate-limit service timed out.",
    );
  });

  it("uses one shared bucket independent of caller-supplied forwarding headers", async () => {
    limit.mockResolvedValue({
      success: true,
      reset: Date.now() + 60_000,
      remaining: 59,
      reason: "success",
    });

    await expect(checkClerkWebhookRateLimit()).resolves.toMatchObject({
      success: true,
      remaining: 59,
    });
    await expect(checkClerkWebhookRateLimit()).resolves.toMatchObject({
      success: true,
      remaining: 59,
    });

    expect(limit).toHaveBeenCalledTimes(2);
    expect(limit.mock.calls[0][0]).toBe(limit.mock.calls[1][0]);
  });
});
