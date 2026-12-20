import type { ProgressEvidence } from "../domain/evidence/progress-evidence";

export type EvidenceProcessingState = Readonly<{
  learnerUserId: string;
  sourceAttemptId: string;
  state: "recorded" | "excluded" | "unresolved" | "failed";
  reason:
    | "no_approved_mapping"
    | "source_not_eligible"
    | "source_version_unavailable"
    | "mapping_version_unavailable"
    | "target_competency_unavailable"
    | "processing_error"
    | null;
  updatedAt: Date;
}>;

export type EvidenceCheckpoint = Readonly<{
  learnerUserId: string;
  cursor: string | null;
  revision: number;
  leaseToken: string | null;
  leaseExpiresAt: Date | null;
  updatedAt: Date;
}>;

export interface ProgressEvidenceRepository {
  createOrGet(
    evidence: ProgressEvidence,
    lease: { token: string; generation: number },
  ): Promise<boolean>;
  findByIdForLearner(input: {
    evidenceId: string;
    learnerUserId: string;
  }): Promise<ProgressEvidence | null>;
  listForLearner(input: {
    learnerUserId: string;
    before?: Readonly<{ occurredAt: Date; id: string }>;
    limit: number;
  }): Promise<readonly ProgressEvidence[]>;
  upsertProcessingState(
    state: EvidenceProcessingState,
    generation: number,
  ): Promise<void>;
  listProcessingStates(input: {
    learnerUserId: string;
    state?: EvidenceProcessingState["state"];
    limit: number;
  }): Promise<readonly EvidenceProcessingState[]>;
  acquireCheckpointLease(input: {
    learnerUserId: string;
    token: string;
    at: Date;
    expiresAt: Date;
  }): Promise<EvidenceCheckpoint | null>;
  advanceCheckpoint(input: {
    learnerUserId: string;
    token: string;
    expectedRevision: number;
    cursor: string | null;
    at: Date;
  }): Promise<boolean>;
  resetCheckpoint(input: { learnerUserId: string; at: Date }): Promise<boolean>;
  releaseCheckpointLease(input: {
    learnerUserId: string;
    token: string;
    at: Date;
  }): Promise<void>;
}
