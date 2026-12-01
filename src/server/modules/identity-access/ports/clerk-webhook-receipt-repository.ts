export type ClerkWebhookReceipt = Readonly<{
  eventId: string;
  eventType: string;
  processedAt: Date;
}>;

export interface ClerkWebhookReceiptRepository {
  hasProcessed(eventId: string): Promise<boolean>;
  record(receipt: ClerkWebhookReceipt): Promise<void>;
}
