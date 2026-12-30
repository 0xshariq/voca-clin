export type TransactionalEmail = Readonly<{
  recipient: string;
  deduplicationKey: string;
  source?: {
    kind:
      | import("../../persistence/mongodb/notice-delivery").NoticeSource
      | "assignment";
    id: string;
    revision: number;
  };
  category:
    | "emergency-access"
    | "invitation"
    | "assignment-withdrawn"
    | "institution-decision"
    | "privacy-update"
    | "enquiry-follow-up"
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
