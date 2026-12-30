import { assertCompatibleRoleCombination } from "./role-combinations";
import { isStaffRole, type StaffRole } from "./staff-role";

export const staffInvitationStatuses = [
  "pending",
  "accepted",
  "revoked",
  "expired",
] as const;
export type StaffInvitationStatus = (typeof staffInvitationStatuses)[number];

export const staffInvitationLifetimeMs = 72 * 60 * 60 * 1000;
export const staffInvitationMaxLifetimeMs = 14 * 24 * 60 * 60 * 1000;

export type StaffInvitation = Readonly<{
  id: string;
  intendedUserId?: string;
  intendedEmail: string;
  roles: readonly StaffRole[];
  status: StaffInvitationStatus;
  reason: string;
  invitedByUserId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedByUserId: string | null;
  acceptedByEmail: string | null;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  revokedReason: string | null;
  revision: number;
}>;

const hashPattern = /^[a-f0-9]{64}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeStaffEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class StaffInvitationInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaffInvitationInvariantError";
  }
}

export function createStaffInvitation(
  input: Readonly<{
    id: string;
    intendedUserId?: string;
    intendedEmail: string;
    roles: readonly StaffRole[];
    reason: string;
    invitedByUserId: string;
    tokenHash: string;
    createdAt: Date;
    expiresAt: Date;
  }>,
): StaffInvitation {
  const email = normalizeStaffEmail(input.intendedEmail);
  if (!emailPattern.test(email) || email.length > 254) {
    throw new StaffInvitationInvariantError(
      "A staff invitation requires a valid intended email address.",
    );
  }
  if (!input.id.trim() || !input.invitedByUserId.trim()) {
    throw new StaffInvitationInvariantError(
      "Staff invitation and inviter identifiers must be non-empty.",
    );
  }
  if (!Array.isArray(input.roles) || input.roles.length === 0) {
    throw new StaffInvitationInvariantError(
      "A staff invitation requires at least one approved role.",
    );
  }
  if (input.roles.some((role) => !isStaffRole(role))) {
    throw new StaffInvitationInvariantError(
      "A staff invitation cannot include an unknown role.",
    );
  }
  const uniqueRoles = [...new Set(input.roles)];
  if (uniqueRoles.length !== input.roles.length) {
    throw new StaffInvitationInvariantError(
      "A staff invitation cannot repeat a role.",
    );
  }
  assertCompatibleRoleCombination(uniqueRoles);
  if (!input.reason.trim() || input.reason.length > 500) {
    throw new StaffInvitationInvariantError(
      "A staff invitation requires a documented reason of at most 500 characters.",
    );
  }
  if (!hashPattern.test(input.tokenHash)) {
    throw new StaffInvitationInvariantError(
      "Staff invitation tokens must be stored only as SHA-256 hashes.",
    );
  }
  if (
    Number.isNaN(input.createdAt.getTime()) ||
    Number.isNaN(input.expiresAt.getTime())
  ) {
    throw new StaffInvitationInvariantError(
      "Staff invitation timestamps must be valid.",
    );
  }
  const lifetime = input.expiresAt.getTime() - input.createdAt.getTime();
  if (lifetime <= 0 || lifetime > staffInvitationMaxLifetimeMs) {
    throw new StaffInvitationInvariantError(
      "Staff invitations must expire within 14 days of creation.",
    );
  }

  return Object.freeze({
    id: input.id,
    intendedUserId: input.intendedUserId,
    intendedEmail: email,
    roles: Object.freeze(uniqueRoles),
    status: "pending" as const,
    reason: input.reason.trim(),
    invitedByUserId: input.invitedByUserId,
    tokenHash: input.tokenHash,
    createdAt: new Date(input.createdAt.getTime()),
    expiresAt: new Date(input.expiresAt.getTime()),
    acceptedAt: null,
    acceptedByUserId: null,
    acceptedByEmail: null,
    revokedAt: null,
    revokedByUserId: null,
    revokedReason: null,
    revision: 1,
  });
}

export type StaffInvitationAcceptance =
  | Readonly<{ eligible: true; reason: "eligible" }>
  | Readonly<{
      eligible: false;
      reason:
        | "expired"
        | "revoked"
        | "already-accepted"
        | "identity-mismatch"
        | "verified-email-required";
    }>;

export function evaluateStaffInvitationAcceptance(
  invitation: StaffInvitation,
  input: Readonly<{ now: Date; verifiedEmail: string | null | undefined }>,
): StaffInvitationAcceptance {
  if (invitation.status === "accepted") {
    return Object.freeze({ eligible: false, reason: "already-accepted" });
  }
  if (invitation.status === "revoked") {
    return Object.freeze({ eligible: false, reason: "revoked" });
  }
  if (
    invitation.status === "expired" ||
    input.now.getTime() >= invitation.expiresAt.getTime()
  ) {
    return Object.freeze({ eligible: false, reason: "expired" });
  }
  const email = input.verifiedEmail
    ? normalizeStaffEmail(input.verifiedEmail)
    : "";
  if (!email) {
    return Object.freeze({
      eligible: false,
      reason: "verified-email-required",
    });
  }
  if (email !== invitation.intendedEmail) {
    return Object.freeze({ eligible: false, reason: "identity-mismatch" });
  }
  return Object.freeze({ eligible: true, reason: "eligible" });
}

export function acceptStaffInvitation(
  invitation: StaffInvitation,
  input: Readonly<{
    at: Date;
    acceptedByUserId: string;
    verifiedEmail: string;
  }>,
): StaffInvitation {
  if (
    invitation.intendedUserId &&
    invitation.intendedUserId !== input.acceptedByUserId
  ) {
    throw new StaffInvitationInvariantError(
      "The intended staff identity does not match.",
    );
  }
  const acceptance = evaluateStaffInvitationAcceptance(invitation, {
    now: input.at,
    verifiedEmail: input.verifiedEmail,
  });
  if (!acceptance.eligible) {
    throw new StaffInvitationInvariantError(
      `The staff invitation cannot be accepted: ${acceptance.reason}.`,
    );
  }
  return Object.freeze({
    ...invitation,
    status: "accepted" as const,
    acceptedAt: new Date(input.at.getTime()),
    acceptedByUserId: input.acceptedByUserId,
    acceptedByEmail: invitation.intendedEmail,
    revision: invitation.revision + 1,
  });
}

export function revokeStaffInvitation(
  invitation: StaffInvitation,
  input: Readonly<{ at: Date; revokedByUserId: string; reason: string }>,
): StaffInvitation {
  if (invitation.status !== "pending") {
    throw new StaffInvitationInvariantError(
      "Only a pending staff invitation can be revoked.",
    );
  }
  if (!input.reason.trim() || input.reason.length > 500) {
    throw new StaffInvitationInvariantError(
      "Revoking a staff invitation requires a documented reason.",
    );
  }
  return Object.freeze({
    ...invitation,
    status: "revoked" as const,
    revokedAt: new Date(input.at.getTime()),
    revokedByUserId: input.revokedByUserId,
    revokedReason: input.reason.trim(),
    revision: invitation.revision + 1,
  });
}
