import {
  type OrganizationPermission,
  type OrganizationRole,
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
