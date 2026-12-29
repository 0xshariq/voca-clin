import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { EmailProvider, TransactionalEmail } from "./email-provider";

const addresses = z.string().trim().email().max(254);
const config = z.object({
  ZOHO_CPAAS_BASE_URL: z
    .string()
    .url()
    .regex(/^https:\/\/cpaas\.zoho\.(?:com|in|eu|com\.au|jp|ca)\/?$/),
  ZOHO_CPAAS_API_KEY: z.string().trim().min(1).max(512),
  EMAIL_FROM_ADDRESS: addresses,
  EMAIL_FROM_NAME: z.literal("VocaClin"),
  EMAIL_REPLY_TO_ADDRESS: addresses,
});

export function zohoProvider(
  env: Record<string, string | undefined>,
  transport: typeof fetch = fetch,
): EmailProvider {
  return {
    async send(message: TransactionalEmail) {
      if (
        env.EMAIL_DELIVERY_ENABLED !== "true" ||
        env.EMAIL_PROVIDER !== "zoho-cpaas"
      )
        return "disabled";
      const options = config.safeParse(env);
      const recipient = addresses.safeParse(message.recipient);
      if (
        !options.success ||
        !recipient.success ||
        !message.deduplicationKey.trim()
      )
        return "failed";
      const settings = options.data;
      const reference = createHash("sha256")
        .update(message.deduplicationKey)
        .digest("hex");
      try {
        const response = await transport(
          new URL("/v1.1/email", settings.ZOHO_CPAAS_BASE_URL),
          {
            method: "POST",
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
            headers: {
              "Content-Type": "application/json",
              Authorization: settings.ZOHO_CPAAS_API_KEY,
            },
            body: JSON.stringify({
              from: {
                address: settings.EMAIL_FROM_ADDRESS,
                name: settings.EMAIL_FROM_NAME,
              },
              to: [{ email_address: { address: recipient.data } }],
              reply_to: [{ address: settings.EMAIL_REPLY_TO_ADDRESS }],
              client_reference: reference,
              subject:
                message.category === "enquiry-received"
                  ? "VocaClin enquiry received"
                  : "VocaClin account notification",
              htmlbody:
                message.category === "enquiry-received"
                  ? "<p>We received your institutional enquiry.</p>"
                  : "<p>You have a new account notification. Sign in to VocaClin to review it.</p>",
            }),
          },
        );
        if (response.ok) return "accepted";
        if (response.status === 429) return "retry";
        if (response.status >= 500 || response.status === 408)
          return "uncertain";
        return "failed";
      } catch {
        return "uncertain";
      }
    },
  };
}
