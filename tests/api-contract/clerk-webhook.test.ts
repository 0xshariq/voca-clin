import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v1/webhooks/clerk/route";

const fixtures = vi.hoisted(() => ({
  processed: new Set<string>(),
  limit: vi.fn(),
  deactivate: vi.fn(),
}));
vi.mock("@/server/application/composition/identity-access", () => ({
  getIdentityAccessRuntime: async () => ({
    unitOfWork: { deactivateByIdentity: fixtures.deactivate },
    webhookReceipts: {
      hasProcessed: async (id: string) => fixtures.processed.has(id),
      record: async ({ eventId }: { eventId: string }) =>
        fixtures.processed.add(eventId),
    },
  }),
}));
vi.mock(
  "@/server/infrastructure/integrations/clerk/clerk-webhook-protection",
  async (original) => ({
    ...(await original<object>()),
    checkClerkWebhookRateLimit: fixtures.limit,
  }),
);

function request(valid = true) {
  const secret = Buffer.alloc(32, 1);
  vi.stubEnv(
    "CLERK_WEBHOOK_SIGNING_SECRET",
    `whsec_${secret.toString("base64")}`,
  );
  const body = JSON.stringify({
    type: "user.deleted",
    data: { id: "user_test" },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secret)
    .update(`msg_test.${timestamp}.${body}`)
    .digest("base64");
  return new NextRequest("https://example.test/api/v1/webhooks/clerk", {
    method: "POST",
    body,
    headers: {
      "svix-id": "msg_test",
      "svix-timestamp": timestamp,
      "svix-signature": `v1,${valid ? signature : "invalid"}`,
    },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  fixtures.processed.clear();
  vi.clearAllMocks();
});

it("rejects invalid signatures before persistence", async () => {
  expect((await POST(request(false))).status).toBe(400);
  expect(fixtures.deactivate).not.toHaveBeenCalled();
});

it("processes a valid signed event only once", async () => {
  fixtures.limit.mockResolvedValue({ success: true });
  expect(await (await POST(request())).json()).toEqual({
    received: true,
    result: "processed",
  });
  expect(await (await POST(request())).json()).toEqual({
    received: true,
    result: "duplicate",
  });
  expect(fixtures.deactivate).toHaveBeenCalledTimes(1);
});

it("returns a bounded retry response for a throttled event", async () => {
  fixtures.limit.mockResolvedValue({ success: false, retryAfterSeconds: 10 });
  const response = await POST(request());
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("10");
  expect(fixtures.deactivate).not.toHaveBeenCalled();
});

it("rejects an oversized payload before verification", async () => {
  expect(
    (
      await POST(
        new NextRequest("https://example.test/api/v1/webhooks/clerk", {
          method: "POST",
          body: "x".repeat(65537),
        }),
      )
    ).status,
  ).toBe(413);
});
