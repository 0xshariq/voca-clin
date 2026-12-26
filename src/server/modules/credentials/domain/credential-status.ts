export const credentialStatuses = ["active", "suspended", "revoked"] as const;

export type CredentialStatus = (typeof credentialStatuses)[number];

export const credentialStatusLabels: Readonly<
  Record<CredentialStatus, string>
> = Object.freeze({
  active: "Active",
  suspended: "Suspended",
  revoked: "Revoked",
});

const allowedStatusTransitions: Readonly<
  Record<CredentialStatus, readonly CredentialStatus[]>
> = Object.freeze({
  active: Object.freeze(["suspended", "revoked"] as const),
  suspended: Object.freeze(["active", "revoked"] as const),
  revoked: Object.freeze([] as const),
});

export class CredentialStatusInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CredentialStatusInvariantError";
  }
}

export function canTransitionCredentialStatus(
  from: CredentialStatus,
  to: CredentialStatus,
): boolean {
  return allowedStatusTransitions[from].includes(to);
}

export function assertCredentialStatusTransition(
  from: CredentialStatus,
  to: CredentialStatus,
): void {
  if (from === "revoked") {
    throw new CredentialStatusInvariantError(
      "A revoked credential is terminal and cannot change status.",
    );
  }
  if (!canTransitionCredentialStatus(from, to)) {
    throw new CredentialStatusInvariantError(
      `A credential cannot move from ${from} to ${to}.`,
    );
  }
}
