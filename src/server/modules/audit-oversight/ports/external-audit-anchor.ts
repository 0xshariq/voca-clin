export type AuditAnchor = Readonly<{
  idempotencyKey: string;
  throughSequence: number;
  chainHash: string;
  anchoredAt: Date;
}>;

export interface ExternalAuditAnchor {
  write(anchor: AuditAnchor): Promise<void>;
  readLatest(): Promise<AuditAnchor | null>;
}
