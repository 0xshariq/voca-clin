import { expect, it, vi } from "vitest";
import { sendEmail } from "@/server/infrastructure/integrations/email";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  deliverNotice,
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

vi.mock("@/server/infrastructure/persistence/mongodb", async (original) => ({
  ...(await original<object>()),
  getDatabase: vi.fn(),
}));

it("separates acknowledgement and queue claims even on the same work item", async () => {
  const test = await createMongoTestDatabase();
  try {
    const db = test.database;
    await db
      .collection<{
        _id: string;
        notice: ReturnType<typeof pendingNotice> & { kind: string };
      }>(noticeSources.enquiry)
      .insertOne({
        _id: "item",
        notice: { ...pendingNotice(1), kind: "enquiry" },
      });
    const delivery = vi.fn(async () => true);
    await deliverNotice(db, "queue", "item", delivery);
    expect(delivery).not.toHaveBeenCalled();
    await deliverNotice(db, "enquiry", "item", delivery);
    expect(delivery).toHaveBeenCalledOnce();
  } finally {
    await test.close();
  }
});

it("deduplicates concurrent delivery, preserves unknown outcomes and enforces recipient limits", async () => {
  const test = await createMongoTestDatabase();
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 202 }));
  try {
    vi.mocked(getDatabase).mockResolvedValue(test.database);
    vi.stubGlobal("fetch", send);
    for (const [key, value] of Object.entries({
      EMAIL_PROVIDER: "zoho-cpaas",
      EMAIL_DELIVERY_ENABLED: "true",
      ZOHO_CPAAS_BASE_URL: "https://cpaas.zoho.com",
      ZOHO_CPAAS_API_KEY: "synthetic",
      EMAIL_FROM_ADDRESS: "mail@example.org",
      EMAIL_CONFIRMED_SENDER: "mail@example.org",
      EMAIL_SENDING_DOMAIN: "example.org",
      EMAIL_FROM_NAME: "VocaClin",
      EMAIL_REPLY_TO_ADDRESS: "reply@example.org",
    }))
      vi.stubEnv(key, value);
    const message = {
      recipient: "person@example.org",
      category: "assignment-due" as const,
      deduplicationKey: "first",
    };
    await Promise.all([sendEmail(message), sendEmail(message)]);
    expect(send).toHaveBeenCalledOnce();
    expect(await sendEmail(message)).toBe("accepted");
    send.mockRejectedValueOnce(new Error("timeout"));
    const uncertain = { ...message, deduplicationKey: "uncertain" };
    expect(await sendEmail(uncertain)).toBe("uncertain");
    expect(await sendEmail(uncertain)).toBe("uncertain");
    for (let index = 0; index < 8; index++)
      await sendEmail({ ...message, deduplicationKey: String(index) });
    expect(
      await sendEmail({ ...message, deduplicationKey: "over-limit" }),
    ).toBe("suppressed");
    expect(send).toHaveBeenCalledTimes(10);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await test.close();
  }
});
