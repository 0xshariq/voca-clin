import type { AuditCheckpoint } from "../domain/audit-checkpoint";

export interface AuditCheckpointRepository {
  insert(checkpoint: AuditCheckpoint): Promise<void>;
  findById(id: string): Promise<AuditCheckpoint | null>;
  findLatest(): Promise<AuditCheckpoint | null>;
  list(): Promise<readonly AuditCheckpoint[]>;
}
