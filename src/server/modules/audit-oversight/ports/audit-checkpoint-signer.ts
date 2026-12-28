export type AuditCheckpointSignature = Readonly<{
  keyId: string;
  signature: string;
}>;

/**
 * Asymmetric checkpoint signing. Private keys exist only in server-side
 * configuration and are never written to records, logs or Blob storage.
 */
export interface AuditCheckpointSigner {
  activeKeyId(): Promise<string>;
  sign(payload: string): Promise<AuditCheckpointSignature>;
}

export interface AuditCheckpointSignatureVerifier {
  verify(
    input: Readonly<{ keyId: string; payload: string; signature: string }>,
  ): Promise<boolean>;
}
