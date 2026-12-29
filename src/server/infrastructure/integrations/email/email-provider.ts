export type TransactionalEmail = Readonly<{
  recipient: string;
  deduplicationKey: string;
  category:
    | "invitation"
    | "assignment-withdrawn"
    | "institution-decision"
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

export type EmailOutcome =
  | "accepted"
  | "delivered"
  | "failed"
  | "disabled"
  | "suppressed"
  | "uncertain"
  | "retry";
export interface EmailProvider {
  send(message: TransactionalEmail): Promise<EmailOutcome>;
}
