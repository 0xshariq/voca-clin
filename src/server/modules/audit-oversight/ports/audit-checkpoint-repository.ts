import type { AuditCheckpoint } from "../domain/audit-checkpoint";

/**
 * Raised when a checkpoint insert loses a race for the same audit sequence, so
 * the generator can re-read the committed checkpoint chain and converge.
 */
export class AuditCheckpointSequenceConflictError extends Error {
  constructor(readonly throughSequence: number) {
    super("A checkpoint already exists for this audit sequence.");
    this.name = "AuditCheckpointSequenceConflictError";
  }
}

export interface AuditCheckpointRepository {
  insert(checkpoint: AuditCheckpoint): Promise<void>;
  findById(id: string): Promise<AuditCheckpoint | null>;
  findLatest(): Promise<AuditCheckpoint | null>;
  list(): Promise<readonly AuditCheckpoint[]>;
}
