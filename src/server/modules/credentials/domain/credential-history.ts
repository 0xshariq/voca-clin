import type { CredentialStatus } from "./credential-status";

export const credentialHistoryEventTypes = [
  "issued",
  "status_changed",
  "corrected",
] as const;

export type CredentialHistoryEventType =
  (typeof credentialHistoryEventTypes)[number];

export const credentialActorKinds = [
  "system",
  "authorized-administrator",
] as const;

export type CredentialActorKind = (typeof credentialActorKinds)[number];

export type CredentialHistoryEvent = Readonly<{
  id: string;
  credentialId: string;
  sequence: number;
  type: CredentialHistoryEventType;
  actorKind: CredentialActorKind;
  actorUserId: string | null;
  reason: string | null;
  fromStatus: CredentialStatus | null;
  toStatus: CredentialStatus | null;
  previousDisplayTitle: string | null;
  newDisplayTitle: string | null;
  at: Date;
}>;

export class CredentialHistoryInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CredentialHistoryInvariantError";
  }
}

export function createIssuedCredentialEvent(
  input: Readonly<{
    id: string;
    credentialId: string;
    sequence: number;
    at: Date;
  }>,
): CredentialHistoryEvent {
  assertEventBase(input);
  if (input.sequence !== 1) {
    throw new CredentialHistoryInvariantError(
      "The issued event must be the first history event.",
    );
  }
  return Object.freeze({
    id: input.id.trim(),
    credentialId: input.credentialId.trim(),
    sequence: 1,
    type: "issued",
    actorKind: "system",
    actorUserId: null,
    reason: null,
    fromStatus: null,
    toStatus: "active",
    previousDisplayTitle: null,
    newDisplayTitle: null,
    at: input.at,
  });
}

export function createStatusChangedCredentialEvent(
  input: Readonly<{
    id: string;
    credentialId: string;
    sequence: number;
    actorUserId: string;
    reason: string;
    from: CredentialStatus;
    to: CredentialStatus;
    at: Date;
  }>,
): CredentialHistoryEvent {
  assertEventBase(input);
  if (input.sequence < 2) {
    throw new CredentialHistoryInvariantError(
      "Status history events must follow the issued event.",
    );
  }
  if (input.from === input.to) {
    throw new CredentialHistoryInvariantError(
      "A status change event requires a different target status.",
    );
  }
  return Object.freeze({
    id: input.id.trim(),
    credentialId: input.credentialId.trim(),
    sequence: input.sequence,
    type: "status_changed",
    actorKind: "authorized-administrator",
    actorUserId: requireActor(input.actorUserId),
    reason: requireReason(input.reason),
    fromStatus: input.from,
    toStatus: input.to,
    previousDisplayTitle: null,
    newDisplayTitle: null,
    at: input.at,
  });
}

export function createCorrectedCredentialEvent(
  input: Readonly<{
    id: string;
    credentialId: string;
    sequence: number;
    actorUserId: string;
    reason: string;
    previousDisplayTitle: string;
    newDisplayTitle: string;
    at: Date;
  }>,
): CredentialHistoryEvent {
  assertEventBase(input);
  if (input.sequence < 2) {
    throw new CredentialHistoryInvariantError(
      "Correction events must follow the issued event.",
    );
  }
  if (input.previousDisplayTitle === input.newDisplayTitle) {
    throw new CredentialHistoryInvariantError(
      "A correction event requires a changed record value.",
    );
  }
  return Object.freeze({
    id: input.id.trim(),
    credentialId: input.credentialId.trim(),
    sequence: input.sequence,
    type: "corrected",
    actorKind: "authorized-administrator",
    actorUserId: requireActor(input.actorUserId),
    reason: requireReason(input.reason),
    fromStatus: null,
    toStatus: null,
    previousDisplayTitle: input.previousDisplayTitle,
    newDisplayTitle: input.newDisplayTitle,
    at: input.at,
  });
}

function assertEventBase(input: {
  id: string;
  credentialId: string;
  sequence: number;
  at: Date;
}): void {
  if (!input.id.trim() || input.id.trim().length > 128) {
    throw new CredentialHistoryInvariantError(
      "Credential history event identity must be valid.",
    );
  }
  if (!input.credentialId.trim() || input.credentialId.trim().length > 128) {
    throw new CredentialHistoryInvariantError(
      "Credential history events require a valid credential identity.",
    );
  }
  if (!Number.isSafeInteger(input.sequence) || input.sequence < 1) {
    throw new CredentialHistoryInvariantError(
      "Credential history sequence must be a positive integer.",
    );
  }
  if (Number.isNaN(input.at.getTime())) {
    throw new CredentialHistoryInvariantError(
      "Credential history event time must be valid.",
    );
  }
}

function requireActor(actorUserId: string): string {
  const normalized = actorUserId.trim();
  if (!normalized || normalized.length > 128) {
    throw new CredentialHistoryInvariantError(
      "Credential history events require a valid administrator identity.",
    );
  }
  return normalized;
}

function requireReason(reason: string): string {
  const normalized = reason.trim();
  if (!normalized || normalized.length > 500) {
    throw new CredentialHistoryInvariantError(
      "Credential history events require a reason.",
    );
  }
  return normalized;
}
