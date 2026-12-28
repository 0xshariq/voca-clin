import type { CourseCompletionCredential } from "../domain/credential";
import type { CredentialHistoryEvent } from "../domain/credential-history";

export type CredentialMutationResult = "applied" | "conflict";

export interface CredentialRepository {
  findById(credentialId: string): Promise<CourseCompletionCredential | null>;
  findByIdForLearner(input: {
    credentialId: string;
    learnerUserId: string;
  }): Promise<CourseCompletionCredential | null>;
  findBySourceEnrolment(input: {
    learnerUserId: string;
    sourceEnrolmentId: string;
  }): Promise<CourseCompletionCredential | null>;
  listForLearner(
    learnerUserId: string,
  ): Promise<readonly CourseCompletionCredential[]>;
  listRecent(limit?: number): Promise<readonly CourseCompletionCredential[]>;
  listHistory(credentialId: string): Promise<readonly CredentialHistoryEvent[]>;
  createOrGetIssued(input: {
    credential: CourseCompletionCredential;
    issuedEvent: CredentialHistoryEvent;
  }): Promise<
    Readonly<{ credential: CourseCompletionCredential; created: boolean }>
  >;
  applyStatusChange(input: {
    credential: CourseCompletionCredential;
    expectedRevision: number;
    event: CredentialHistoryEvent;
  }): Promise<CredentialMutationResult>;
  applyCorrection(input: {
    credential: CourseCompletionCredential;
    expectedRevision: number;
    event: CredentialHistoryEvent;
  }): Promise<CredentialMutationResult>;
}
