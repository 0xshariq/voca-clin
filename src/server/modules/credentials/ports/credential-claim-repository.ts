import type { ExternalCredentialClaim } from "../domain/credential-claim/credential-claim";

export interface CredentialClaimRepository {
  listForLearner(
    learnerUserId: string,
  ): Promise<readonly ExternalCredentialClaim[]>;
  countForLearner(learnerUserId: string): Promise<number>;
  findByIdForLearner(input: {
    claimId: string;
    learnerUserId: string;
  }): Promise<ExternalCredentialClaim | null>;
  create(claim: ExternalCredentialClaim): Promise<void>;
  updateIfRevision(input: {
    claim: ExternalCredentialClaim;
    expectedRevision: number;
  }): Promise<boolean>;
  deleteIfRevision(input: {
    claimId: string;
    learnerUserId: string;
    expectedRevision: number;
  }): Promise<boolean>;
}
