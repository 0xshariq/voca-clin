import "server-only";

import {
  createPrivateKey,
  createPublicKey,
  sign as signBytes,
  verify as verifyBytes,
} from "node:crypto";
import type {
  AuditCheckpointSignature,
  AuditCheckpointSignatureVerifier,
  AuditCheckpointSigner,
} from "../../ports/audit-checkpoint-signer";

export type AuditCheckpointKey = Readonly<{
  keyId: string;
  publicKeyPem: string;
  privateKeyPem?: string;
}>;

export type AuditCheckpointKeyConfiguration = Readonly<{
  activeKeyId: string | null;
  keys: readonly AuditCheckpointKey[];
}>;

export class AuditSigningKeyUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuditSigningKeyUnavailableError";
  }
}

const keyIdPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/**
 * Reads server-side key configuration. `AUDIT_CHECKPOINT_KEYS` is a JSON array
 * of `{ keyId, publicKeyPem, privateKeyPem? }`. Historical keys keep their
 * public key only; the active key also carries a private key. Never log or
 * persist this configuration.
 */
export function parseAuditCheckpointKeyConfiguration(
  environment: Record<string, string | undefined>,
): AuditCheckpointKeyConfiguration {
  const raw = environment.AUDIT_CHECKPOINT_KEYS;
  if (!raw?.trim()) {
    return Object.freeze({ activeKeyId: null, keys: Object.freeze([]) });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return Object.freeze({ activeKeyId: null, keys: Object.freeze([]) });
  }
  if (!Array.isArray(parsed)) {
    return Object.freeze({ activeKeyId: null, keys: Object.freeze([]) });
  }
  const keys: AuditCheckpointKey[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Record<string, unknown>;
    if (
      typeof candidate.keyId !== "string" ||
      !keyIdPattern.test(candidate.keyId) ||
      typeof candidate.publicKeyPem !== "string" ||
      !candidate.publicKeyPem.includes("BEGIN PUBLIC KEY")
    ) {
      continue;
    }
    keys.push(
      Object.freeze({
        keyId: candidate.keyId,
        publicKeyPem: candidate.publicKeyPem,
        privateKeyPem:
          typeof candidate.privateKeyPem === "string" &&
          candidate.privateKeyPem.includes("BEGIN PRIVATE KEY")
            ? candidate.privateKeyPem
            : undefined,
      }),
    );
  }
  const activeKeyId =
    typeof environment.AUDIT_CHECKPOINT_ACTIVE_KEY_ID === "string" &&
    keyIdPattern.test(environment.AUDIT_CHECKPOINT_ACTIVE_KEY_ID)
      ? environment.AUDIT_CHECKPOINT_ACTIVE_KEY_ID
      : null;
  return Object.freeze({
    activeKeyId,
    keys: Object.freeze(keys),
  });
}

/**
 * Ed25519 signing and verification. Verification supports every configured
 * public key so key rotation never invalidates historical checkpoints.
 */
export class Ed25519AuditCheckpointSigner
  implements AuditCheckpointSigner, AuditCheckpointSignatureVerifier
{
  private readonly keys: ReadonlyMap<string, AuditCheckpointKey>;

  constructor(private readonly configuration: AuditCheckpointKeyConfiguration) {
    this.keys = new Map(configuration.keys.map((key) => [key.keyId, key]));
  }

  async activeKeyId(): Promise<string> {
    const activeKeyId = this.configuration.activeKeyId;
    if (!activeKeyId) {
      throw new AuditSigningKeyUnavailableError(
        "No active audit checkpoint signing key is configured.",
      );
    }
    return activeKeyId;
  }

  async sign(payload: string): Promise<AuditCheckpointSignature> {
    const activeKeyId = await this.activeKeyId();
    const key = this.keys.get(activeKeyId);
    if (!key?.privateKeyPem) {
      throw new AuditSigningKeyUnavailableError(
        "The active audit checkpoint signing key has no server-side private key.",
      );
    }
    const signature = signBytes(
      null,
      Buffer.from(payload, "utf8"),
      createPrivateKey(key.privateKeyPem),
    ).toString("base64");
    return Object.freeze({ keyId: activeKeyId, signature });
  }

  async verify(
    input: Readonly<{ keyId: string; payload: string; signature: string }>,
  ): Promise<boolean> {
    const key = this.keys.get(input.keyId);
    if (!key) return false;
    try {
      return verifyBytes(
        null,
        Buffer.from(input.payload, "utf8"),
        createPublicKey(key.publicKeyPem),
        Buffer.from(input.signature, "base64"),
      );
    } catch {
      return false;
    }
  }
}
