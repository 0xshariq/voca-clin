import type { OrganizationRole } from "../membership/organization-role";

export const ORGANIZATION_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type OrganizationInvitation = Readonly<{
  id: string;
  organizationId: string;
  intendedUserId?: string;
  adultPolicy?: string;
  email: string;
  roles: readonly OrganizationRole[];
  tokenDigest: string;
  status: "pending" | "accepted" | "revoked";
  expiresAt: Date;
  acceptedByUserId: string | null;
  acceptedAt: Date | null;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export class InvitationInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvitationInvariantError";
  }
}

export class InvitationValidityError extends InvitationInvariantError {
  constructor() {
    super("Invitation is invalid, expired, or already used.");
    this.name = "InvitationValidityError";
  }
}

export class OrganizationCapacityError extends Error {
  constructor() {
    super("Organization capacity has been reached.");
    this.name = "OrganizationCapacityError";
  }
}

export class InvitationEmailMismatchError extends InvitationInvariantError {
  constructor() {
    super("Invitation email does not match the verified account email.");
    this.name = "InvitationEmailMismatchError";
  }
}

export function createOrganizationInvitation(
  input: Readonly<{
    id: string;
    organizationId: string;
    intendedUserId?: string;
    adultPolicy?: string;
    email: string;
    roles: readonly OrganizationRole[];
    tokenDigest: string;
    createdByUserId: string;
    createdAt: Date;
  }>,
): OrganizationInvitation {
  const email = input.email.trim().toLowerCase();
  if (
    !input.id.trim() ||
    !input.organizationId.trim() ||
    !input.createdByUserId.trim()
  ) {
    throw new InvitationInvariantError(
      "Invitation must be scoped to an organization and inviter.",
    );
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new InvitationInvariantError("A valid invitee email is required.");
  }
  if (!input.tokenDigest.trim() || input.tokenDigest.length > 256) {
    throw new InvitationInvariantError("Invitation token digest is required.");
  }
  if (!input.roles.length || new Set(input.roles).size !== input.roles.length) {
    throw new InvitationInvariantError(
      "Invitation must contain unique organization roles.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new InvitationInvariantError(
      "Invitation creation time must be valid.",
    );
  }
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    intendedUserId: input.intendedUserId,
    adultPolicy: input.adultPolicy,
    email,
    roles: Object.freeze([...input.roles]),
    tokenDigest: input.tokenDigest,
    status: "pending",
    expiresAt: new Date(
      input.createdAt.getTime() + ORGANIZATION_INVITATION_TTL_MS,
    ),
    acceptedByUserId: null,
    acceptedAt: null,
    createdByUserId: input.createdByUserId.trim(),
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}

export function isInvitationPending(
  invitation: OrganizationInvitation,
  at: Date,
): boolean {
  return invitation.status === "pending" && invitation.expiresAt > at;
}

export function acceptOrganizationInvitation(
  input: Readonly<{
    invitation: OrganizationInvitation;
    verifiedEmail: string;
    userId: string;
    tokenDigest: string;
    at: Date;
  }>,
): OrganizationInvitation {
  const { invitation } = input;
  if (
    !isInvitationPending(invitation, input.at) ||
    invitation.tokenDigest !== input.tokenDigest
  ) {
    throw new InvitationValidityError();
  }
  if (
    (invitation.intendedUserId && invitation.intendedUserId !== input.userId) ||
    invitation.email !== input.verifiedEmail.trim().toLowerCase()
  ) {
    throw new InvitationEmailMismatchError();
  }
  if (!input.userId.trim()) {
    throw new InvitationInvariantError(
      "An authenticated internal user is required.",
    );
  }
  return Object.freeze({
    ...invitation,
    status: "accepted",
    acceptedByUserId: input.userId.trim(),
    acceptedAt: input.at,
    updatedAt: input.at,
  });
}

export function resendOrganizationInvitation(
  input: Readonly<{
    invitation: OrganizationInvitation;
    newTokenDigest: string;
    at: Date;
  }>,
): OrganizationInvitation {
  if (input.invitation.status === "accepted") {
    throw new InvitationInvariantError(
      "An accepted invitation cannot be resent.",
    );
  }
  if (
    !input.newTokenDigest.trim() ||
    input.newTokenDigest === input.invitation.tokenDigest
  ) {
    throw new InvitationInvariantError(
      "Resending requires a fresh token digest.",
    );
  }
  return Object.freeze({
    ...input.invitation,
    tokenDigest: input.newTokenDigest,
    status: "pending",
    expiresAt: new Date(input.at.getTime() + ORGANIZATION_INVITATION_TTL_MS),
    acceptedByUserId: null,
    acceptedAt: null,
    updatedAt: input.at,
  });
}

export function revokeOrganizationInvitation(
  invitation: OrganizationInvitation,
  at: Date,
): OrganizationInvitation {
  if (invitation.status !== "pending") {
    throw new InvitationInvariantError(
      "Only a pending invitation can be revoked.",
    );
  }
  return Object.freeze({ ...invitation, status: "revoked", updatedAt: at });
}
