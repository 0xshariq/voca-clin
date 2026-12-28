import type { AccessCapability } from "../../../identity-access/ports/access-policy-provider";
import {
  getStaffPermissionDefinition,
  isGrantablePermission,
  isStaffPermissionCode,
} from "./permission-catalog";
import type { StaffRole } from "./staff-role";

export const individualGrantMaxDurationMs = 30 * 24 * 60 * 60 * 1000;

export class IndividualGrantInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IndividualGrantInvariantError";
  }
}

export type StaffIndividualGrant = Readonly<{
  id: string;
  userId: string;
  code: string;
  scope: string;
  capability: AccessCapability;
  reason: string;
  grantedByUserId: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  revokeReason: string | null;
}>;

export type StaffIndividualRestriction = Readonly<{
  id: string;
  userId: string;
  code: string;
  scope: string;
  capability: AccessCapability;
  reason: string;
  restrictedByUserId: string;
  createdAt: Date;
  expiresAt: Date | null;
  liftedAt: Date | null;
  liftedByUserId: string | null;
}>;

function validateReason(reason: string, action: string) {
  if (!reason.trim() || reason.length > 500) {
    throw new IndividualGrantInvariantError(
      `${action} requires a documented reason of at most 500 characters.`,
    );
  }
}

/**
 * Individual grants can only carry non-security-sensitive capabilities, never
 * substitute for protected role assignment, and always expire.
 */
export function createStaffIndividualGrant(
  input: Readonly<{
    id: string;
    userId: string;
    code: string;
    scope: string;
    reason: string;
    grantedByUserId: string;
    createdAt: Date;
    expiresAt: Date;
  }>,
): StaffIndividualGrant {
  if (!input.id.trim() || !input.userId.trim() || !input.scope.trim()) {
    throw new IndividualGrantInvariantError(
      "An individual grant requires identifiers and a defined scope.",
    );
  }
  if (
    !isStaffPermissionCode(input.code) ||
    !isGrantablePermission(input.code)
  ) {
    throw new IndividualGrantInvariantError(
      "Individual grants cannot assign security-sensitive capabilities or protected roles.",
    );
  }
  const permission = getStaffPermissionDefinition(input.code);
  if (!permission.grantable) {
    throw new IndividualGrantInvariantError(
      "The requested capability is not grantable individually.",
    );
  }
  validateReason(input.reason, "Granting an individual capability");
  if (input.grantedByUserId === input.userId) {
    throw new IndividualGrantInvariantError(
      "Nobody may grant additional authority to themselves.",
    );
  }
  if (
    Number.isNaN(input.createdAt.getTime()) ||
    Number.isNaN(input.expiresAt.getTime())
  ) {
    throw new IndividualGrantInvariantError(
      "Individual grant timestamps must be valid.",
    );
  }
  const duration = input.expiresAt.getTime() - input.createdAt.getTime();
  if (duration <= 0 || duration > individualGrantMaxDurationMs) {
    throw new IndividualGrantInvariantError(
      "Individual grants must expire within 30 days of creation.",
    );
  }
  return Object.freeze({
    id: input.id,
    userId: input.userId,
    code: permission.code,
    scope: input.scope.trim(),
    capability: permission.capability,
    reason: input.reason.trim(),
    grantedByUserId: input.grantedByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    expiresAt: new Date(input.expiresAt.getTime()),
    revokedAt: null,
    revokedByUserId: null,
    revokeReason: null,
  });
}

export function revokeStaffIndividualGrant(
  grant: StaffIndividualGrant,
  input: Readonly<{ at: Date; revokedByUserId: string; reason: string }>,
): StaffIndividualGrant {
  if (grant.revokedAt) {
    throw new IndividualGrantInvariantError("The individual grant is revoked.");
  }
  validateReason(input.reason, "Revoking an individual grant");
  return Object.freeze({
    ...grant,
    revokedAt: new Date(input.at.getTime()),
    revokedByUserId: input.revokedByUserId,
    revokeReason: input.reason.trim(),
  });
}

export function createStaffIndividualRestriction(
  input: Readonly<{
    id: string;
    userId: string;
    code: string;
    scope: string;
    reason: string;
    restrictedByUserId: string;
    createdAt: Date;
    expiresAt: Date | null;
  }>,
): StaffIndividualRestriction {
  if (!input.id.trim() || !input.userId.trim() || !input.scope.trim()) {
    throw new IndividualGrantInvariantError(
      "An individual restriction requires identifiers and a defined scope.",
    );
  }
  if (!isStaffPermissionCode(input.code)) {
    throw new IndividualGrantInvariantError(
      "An individual restriction requires an approved capability.",
    );
  }
  const permission = getStaffPermissionDefinition(input.code);
  validateReason(input.reason, "Restricting an individual capability");
  if (input.restrictedByUserId === input.userId) {
    throw new IndividualGrantInvariantError(
      "Nobody may restrict their own authority to bypass approval controls.",
    );
  }
  if (
    Number.isNaN(input.createdAt.getTime()) ||
    (input.expiresAt !== null && Number.isNaN(input.expiresAt.getTime()))
  ) {
    throw new IndividualGrantInvariantError(
      "Individual restriction timestamps must be valid.",
    );
  }
  if (
    input.expiresAt !== null &&
    input.expiresAt.getTime() <= input.createdAt.getTime()
  ) {
    throw new IndividualGrantInvariantError(
      "An individual restriction must expire after it is recorded.",
    );
  }
  return Object.freeze({
    id: input.id,
    userId: input.userId,
    code: permission.code,
    scope: input.scope.trim(),
    capability: permission.capability,
    reason: input.reason.trim(),
    restrictedByUserId: input.restrictedByUserId,
    createdAt: new Date(input.createdAt.getTime()),
    expiresAt:
      input.expiresAt === null ? null : new Date(input.expiresAt.getTime()),
    liftedAt: null,
    liftedByUserId: null,
  });
}

export function liftStaffIndividualRestriction(
  restriction: StaffIndividualRestriction,
  input: Readonly<{ at: Date; liftedByUserId: string }>,
): StaffIndividualRestriction {
  if (restriction.liftedAt) {
    throw new IndividualGrantInvariantError(
      "The restriction is already lifted.",
    );
  }
  return Object.freeze({
    ...restriction,
    liftedAt: new Date(input.at.getTime()),
    liftedByUserId: input.liftedByUserId,
  });
}

export function roleLabel(role: StaffRole): string {
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
