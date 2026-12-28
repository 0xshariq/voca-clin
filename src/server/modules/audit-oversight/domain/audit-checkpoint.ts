export type AuditCheckpoint = Readonly<{
  id: string;
  keyId: string;
  throughSequence: number;
  chainHash: string;
  previousCheckpointId: string | null;
  createdAt: Date;
  signature: string;
}>;

export class AuditCheckpointInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditCheckpointInvariantError";
  }
}

const hashPattern = /^[a-f0-9]{64}$/;
const keyIdPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const signaturePattern = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Canonical signed payload. The signature covers the checkpoint identity, the
 * signing key identifier, the covered sequence, the chain hash at that
 * sequence, the previous checkpoint and the timestamp.
 */
export function auditCheckpointSigningPayload(
  checkpoint: Readonly<{
    id: string;
    keyId: string;
    throughSequence: number;
    chainHash: string;
    previousCheckpointId: string | null;
    createdAt: Date;
  }>,
): string {
  return JSON.stringify({
    id: checkpoint.id,
    keyId: checkpoint.keyId,
    throughSequence: checkpoint.throughSequence,
    chainHash: checkpoint.chainHash,
    previousCheckpointId: checkpoint.previousCheckpointId,
    createdAt: checkpoint.createdAt.toISOString(),
  });
}

export function createAuditCheckpoint(input: AuditCheckpoint): AuditCheckpoint {
  if (!input.id.trim() || !keyIdPattern.test(input.keyId)) {
    throw new AuditCheckpointInvariantError(
      "A checkpoint requires an identifier and a signing key identifier.",
    );
  }
  if (
    !Number.isSafeInteger(input.throughSequence) ||
    input.throughSequence < 0
  ) {
    throw new AuditCheckpointInvariantError(
      "A checkpoint must identify the covered audit sequence.",
    );
  }
  if (!hashPattern.test(input.chainHash)) {
    throw new AuditCheckpointInvariantError(
      "A checkpoint requires a SHA-256 chain hash.",
    );
  }
  if (!signaturePattern.test(input.signature) || input.signature.length < 40) {
    throw new AuditCheckpointInvariantError(
      "A checkpoint requires a valid Ed25519 signature.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new AuditCheckpointInvariantError(
      "A checkpoint requires a valid creation time.",
    );
  }
  return Object.freeze({
    id: input.id,
    keyId: input.keyId,
    throughSequence: input.throughSequence,
    chainHash: input.chainHash,
    previousCheckpointId: input.previousCheckpointId,
    createdAt: new Date(input.createdAt.getTime()),
    signature: input.signature,
  });
}
