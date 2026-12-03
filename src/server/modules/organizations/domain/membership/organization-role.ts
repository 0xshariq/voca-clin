export const organizationRoles = [
  "owner",
  "admin",
  "coordinator",
  "teacher",
  "evaluator",
  "learner",
] as const;

export type OrganizationRole = (typeof organizationRoles)[number];

export const organizationPermissions = [
  "organization:read",
  "organization:update",
  "organization:close",
  "members:read",
  "members:invite",
  "members:manage",
  "cohorts:read",
  "cohorts:manage",
  "assignments:manage",
  "assignments:read",
] as const;

export type OrganizationPermission = (typeof organizationPermissions)[number];

const rolePermissions: Readonly<
  Record<OrganizationRole, readonly OrganizationPermission[]>
> = {
  owner: organizationPermissions,
  admin: [
    "organization:read",
    "organization:update",
    "members:read",
    "members:invite",
    "members:manage",
    "cohorts:read",
    "cohorts:manage",
    "assignments:manage",
    "assignments:read",
  ],
  coordinator: [
    "organization:read",
    "members:read",
    "members:invite",
    "cohorts:read",
    "cohorts:manage",
    "assignments:manage",
    "assignments:read",
  ],
  teacher: ["organization:read", "cohorts:read", "assignments:read"],
  evaluator: ["organization:read"],
  learner: ["organization:read"],
};

export function roleHasOrganizationPermission(
  role: OrganizationRole,
  permission: OrganizationPermission,
): boolean {
  return rolePermissions[role].includes(permission);
}
