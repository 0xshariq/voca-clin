import "server-only";

import type { Db, Document } from "mongodb";
import type {
  ClerkWebhookReceipt,
  ClerkWebhookReceiptRepository,
} from "@/server/modules/identity-access/ports/clerk-webhook-receipt-repository";

export const clerkWebhookReceiptsCollection = "vc_clerk_webhook_receipts";

type ReceiptDocument = Document & ClerkWebhookReceipt;

export class ClerkWebhookReceiptMongoRepository
  implements ClerkWebhookReceiptRepository
{
  constructor(private readonly database: Db) {}

  async hasProcessed(eventId: string): Promise<boolean> {
    return (
      (await this.database
        .collection<ReceiptDocument>(clerkWebhookReceiptsCollection)
        .findOne({ eventId }, { projection: { _id: 1 } })) !== null
    );
  }

  async record(receipt: ClerkWebhookReceipt): Promise<void> {
    try {
      await this.database
        .collection<ReceiptDocument>(clerkWebhookReceiptsCollection)
        .insertOne(receipt);
    } catch (error) {
      if (isDuplicateKeyError(error)) return;
      throw error;
    }
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}
