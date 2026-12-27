import {
  isOrdinaryOrganizationRole,
  isOrganizationRole,
  type OrganizationPermission,
  type OrganizationRole,
  organizationRoles,
  roleHasOrganizationPermission,
} from "./organization-role";

export type OrganizationMembership = Readonly<{
  id: string;
  organizationId: string;
  userId: string;
  roles: readonly OrganizationRole[];
  status: "active" | "removed";
  joinedAt: Date;
  removedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}>;

export class LastOrganizationOwnerError extends Error {
  constructor() {
    super("An organization must retain at least one owner.");
    this.name = "LastOrganizationOwnerError";
  }
}

export class MembershipInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MembershipInvariantError";
  }
}

export function createOrganizationMembership(
  input: Readonly<{
    id: string;
    organizationId: string;
    userId: string;
    roles: readonly OrganizationRole[];
    joinedAt: Date;
  }>,
): OrganizationMembership {
  if (
    !input.id.trim() ||
    !input.organizationId.trim() ||
    !input.userId.trim()
  ) {
    throw new MembershipInvariantError(
      "Membership must be scoped to an organization and internal user.",
    );
  }
  if (
    input.roles.length === 0 ||
    new Set(input.roles).size !== input.roles.length
  ) {
    throw new MembershipInvariantError(
      "Membership must have unique organization roles.",
    );
  }
  if (Number.isNaN(input.joinedAt.getTime())) {
    throw new MembershipInvariantError("Membership join time must be valid.");
  }
  return Object.freeze({
    id: input.id.trim(),
    organizationId: input.organizationId.trim(),
    userId: input.userId.trim(),
    roles: Object.freeze([...input.roles]),
    status: "active",
    joinedAt: input.joinedAt,
    removedAt: null,
    createdAt: input.joinedAt,
    updatedAt: input.joinedAt,
  });
}

export function membershipHasPermission(
  membership: OrganizationMembership,
  organizationId: string,
  permission: OrganizationPermission,
): boolean {
  if (
    membership.status !== "active" ||
    membership.organizationId !== organizationId
  ) {
    return false;
  }
  return membership.roles.some((role) =>
    roleHasOrganizationPermission(role, permission),
  );
}

export class MembershipRoleAuthorizationError extends Error {
  constructor() {
    super("This role change is not authorized for the acting member.");
    this.name = "MembershipRoleAuthorizationError";
  }
}

export function normalizeRoles(
  roles: readonly OrganizationRole[],
): readonly OrganizationRole[] {
  if (
    roles.length === 0 ||
    roles.some((role) => !isOrganizationRole(role)) ||
    new Set(roles).size !== roles.length
  ) {
    throw new MembershipInvariantError(
      "Membership must have unique supported organization roles.",
    );
  }
  const order = new Map(organizationRoles.map((role, index) => [role, index]));
  return Object.freeze(
    [...roles].sort(
      (first, second) => (order.get(first) ?? 0) - (order.get(second) ?? 0),
    ),
  );
}

/**
 * An owner may manage every role. An admin without the owner role may only
 * manage ordinary roles on ordinary members and can never grant or alter
 * admin or owner authority.
 */
export function canManageOrganizationMemberRoles(
  actor: OrganizationMembership,
  target: OrganizationMembership,
  nextRoles: readonly OrganizationRole[],
): boolean {
  if (
    actor.status !== "active" ||
    target.status !== "active" ||
    actor.organizationId !== target.organizationId ||
    actor.userId === target.userId ||
    !Array.isArray(nextRoles) ||
    nextRoles.length === 0 ||
    nextRoles.some((role) => !isOrganizationRole(role)) ||
    new Set(nextRoles).size !== nextRoles.length
  ) {
    return false;
  }
  if (actor.roles.includes("owner")) return true;
  if (!actor.roles.includes("admin")) return false;
  const targetIsPrivileged = target.roles.some(
    (role) => role === "owner" || role === "admin",
  );
  return !targetIsPrivileged && nextRoles.every(isOrdinaryOrganizationRole);
}

export function canRemoveOrganizationMember(
  actor: OrganizationMembership,
  target: OrganizationMembership,
): boolean {
  if (
    actor.status !== "active" ||
    target.status !== "active" ||
    actor.organizationId !== target.organizationId ||
    actor.userId === target.userId
  ) {
    return false;
  }
  if (actor.roles.includes("owner")) return true;
  if (!actor.roles.includes("admin")) return false;
  return target.roles.every(isOrdinaryOrganizationRole);
}

export function requiresPrivilegedRoleConfirmation(
  currentRoles: readonly OrganizationRole[],
  nextRoles: readonly OrganizationRole[],
): boolean {
  const privileged: readonly OrganizationRole[] = ["owner", "admin"];
  return [...privileged].some(
    (role) => currentRoles.includes(role) !== nextRoles.includes(role),
  );
}

export function changeOrganizationMembershipRoles(
  target: OrganizationMembership,
  input: Readonly<{
    actor: OrganizationMembership;
    nextRoles: readonly OrganizationRole[];
    at: Date;
  }>,
): OrganizationMembership {
  if (Number.isNaN(input.at.getTime())) {
    throw new MembershipInvariantError("Membership change time must be valid.");
  }
  const nextRoles = normalizeRoles(input.nextRoles);
  if (!canManageOrganizationMemberRoles(input.actor, target, nextRoles)) {
    throw new MembershipRoleAuthorizationError();
  }
  return Object.freeze({
    ...target,
    roles: nextRoles,
    updatedAt: input.at,
  });
}
