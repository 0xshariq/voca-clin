import { expect, it, vi } from "vitest";
import { zohoProvider } from "@/server/infrastructure/integrations/email/zoho";

const config = {
  EMAIL_PROVIDER: "zoho-cpaas",
  EMAIL_DELIVERY_ENABLED: "true",
  ZOHO_CPAAS_BASE_URL: "https://cpaas.zoho.com",
  ZOHO_CPAAS_API_KEY: "synthetic",
  EMAIL_FROM_ADDRESS: "test@example.org",
  EMAIL_CONFIRMED_SENDER: "test@example.org",
  EMAIL_SENDING_DOMAIN: "example.org",
  EMAIL_FROM_NAME: "VocaClin",
  EMAIL_REPLY_TO_ADDRESS: "care@example.org",
};
const message = {
  recipient: "learner@example.org",
  deduplicationKey: "case-secret",
  category: "assignment-due" as const,
};

it("requires explicit delivery gates and rejects unexpected provider origins", async () => {
  const transport = vi.fn<typeof fetch>();
  expect(
    await zohoProvider(
      { ...config, EMAIL_DELIVERY_ENABLED: "false" },
      transport,
    ).send(message),
  ).toBe("disabled");
  expect(
    await zohoProvider(
      { ...config, ZOHO_CPAAS_BASE_URL: "https://cpaas.zoho.com.example.org" },
      transport,
    ).send(message),
  ).toBe("failed");
  expect(transport).not.toHaveBeenCalled();
});
it("distinguishes acceptance, rate limits and ambiguous outcomes without exposing a case reference", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 202 }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockRejectedValueOnce(new Error("timeout"));
  const provider = zohoProvider(config, transport);
  expect(await provider.send(message)).toBe("accepted");
  const [url, request] = transport.mock.calls[0];
  expect(String(url)).toBe("https://cpaas.zoho.com/v1.1/email");
  expect(request?.body).not.toContain("case-secret");
  expect(JSON.parse(String(request?.body)).to).toEqual([
    { email_address: { address: message.recipient } },
  ]);
  expect(await provider.send(message)).toBe("retry");
  expect(await provider.send(message)).toBe("uncertain");
});

it("requires exact sender confirmation and a matching domain before contacting the provider", async () => {
  const transport = vi.fn<typeof fetch>();
  expect(
    await zohoProvider(
      { ...config, EMAIL_CONFIRMED_SENDER: "" },
      transport,
    ).send(message),
  ).toBe("disabled");
  expect(
    await zohoProvider(
      { ...config, EMAIL_CONFIRMED_SENDER: "another@example.org" },
      transport,
    ).send(message),
  ).toBe("failed");
  expect(
    await zohoProvider(
      { ...config, EMAIL_SENDING_DOMAIN: "other.example" },
      transport,
    ).send(message),
  ).toBe("failed");
  expect(
    await zohoProvider(
      { ...config, EMAIL_REPLY_TO_ADDRESS: "reply@other.example" },
      transport,
    ).send(message),
  ).toBe("failed");
  expect(transport).not.toHaveBeenCalled();
});
