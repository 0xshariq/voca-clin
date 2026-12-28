export type TransactionalEmail = Readonly<{
  recipient: string;
  deduplicationKey: string;
  category:
    | "invitation"
    | "assignment-published"
    | "assignment-updated"
    | "assignment-due"
    | "approval-request"
    | "approval-decision"
    | "case-assigned"
    | "queue-handoff"
    | "access-expiring"
    | "enquiry-received"
    | "appeal-outcome";
}>;

export interface EmailProvider {
  send(message: TransactionalEmail): Promise<"sent" | "failed" | "disabled">;
}
