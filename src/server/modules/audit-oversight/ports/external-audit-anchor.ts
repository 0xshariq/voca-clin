export type AuditAnchor = Readonly<{
  /** Unique, non-overwriting key derived from the checkpoint identity. */
  idempotencyKey: string;
  checkpointId: string;
  throughSequence: number;
  chainHash: string;
  keyId: string;
  signature: string;
  previousCheckpointId: string | null;
  anchoredAt: Date;
}>;

/**
 * Private external anchor storage. Anchors never contain signing secrets or
 * learner data. Write must not overwrite an existing anchor.
 */
export interface ExternalAuditAnchor {
  write(anchor: AuditAnchor): Promise<void>;
  readLatest(): Promise<AuditAnchor | null>;
  readByCheckpointId(checkpointId: string): Promise<AuditAnchor | null>;
}
