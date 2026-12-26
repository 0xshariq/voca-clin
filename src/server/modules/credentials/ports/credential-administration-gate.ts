export const credentialAdministrationOperations = [
  "status_change",
  "correction",
] as const;

export type CredentialAdministrationOperation =
  (typeof credentialAdministrationOperations)[number];

export type CredentialAuthorizationDecision = Readonly<{
  allowed: boolean;
  reason?: string;
}>;

export interface CredentialAdministrationGate {
  authorize(
    input: Readonly<{
      operation: CredentialAdministrationOperation;
      actorUserId: string;
      credentialId: string;
      reason: string;
    }>,
  ): Promise<CredentialAuthorizationDecision>;
}

export interface ClaimVerificationGate {
  authorize(
    input: Readonly<{
      actorUserId: string;
      claimId: string;
      reason: string;
    }>,
  ): Promise<CredentialAuthorizationDecision>;
}
