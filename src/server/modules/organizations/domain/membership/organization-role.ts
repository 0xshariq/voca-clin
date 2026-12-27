export const organizationRoles = [
  "owner",
  "admin",
  "coordinator",
  "teacher",
  "evaluator",
  "learner",
] as const;

export type OrganizationRole = (typeof organizationRoles)[number];

export const ordinaryOrganizationRoles = [
  "coordinator",
  "teacher",
  "evaluator",
  "learner",
] as const;

export type OrdinaryOrganizationRole =
  (typeof ordinaryOrganizationRoles)[number];

export const organizationPermissions = [
  "organization:read",
  "organization:update",
  "organization:close",
  "members:read",
  "members:invite",
  "members:manage",
  "members:manage-privileged",
  "cohorts:read",
  "cohorts:manage",
  "assignments:manage",
  "assignments:read",
  "question-banks:read",
  "question-banks:manage",
  "examinations:read",
  "examinations:author",
  "reports:view",
  "reports:download",
  "reports:export",
  "reports:share",
] as const;

export type OrganizationPermission = (typeof organizationPermissions)[number];

/**
 * Report actions that exist as separate classifications but are granted to no
 * organization role in Release 1 (view-only reporting).
 */
export const restrictedReportPermissions: readonly OrganizationPermission[] = [
  "reports:download",
  "reports:export",
  "reports:share",
];

const rolePermissions: Readonly<
  Record<OrganizationRole, readonly OrganizationPermission[]>
> = {
  owner: [
    "organization:read",
    "organization:update",
    "organization:close",
    "members:read",
    "members:invite",
    "members:manage",
    "members:manage-privileged",
    "cohorts:read",
    "cohorts:manage",
    "assignments:manage",
    "assignments:read",
    "question-banks:read",
    "question-banks:manage",
    "examinations:read",
    "examinations:author",
    "reports:view",
  ],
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
    "question-banks:read",
    "question-banks:manage",
    "examinations:read",
    "examinations:author",
    "reports:view",
  ],
  coordinator: [
    "organization:read",
    "members:read",
    "members:invite",
    "cohorts:read",
    "cohorts:manage",
    "assignments:manage",
    "assignments:read",
    "question-banks:read",
    "question-banks:manage",
    "examinations:read",
    "examinations:author",
    "reports:view",
  ],
  teacher: [
    "organization:read",
    "cohorts:read",
    "assignments:read",
    "question-banks:read",
    "examinations:read",
    "reports:view",
  ],
  evaluator: ["organization:read"],
  learner: ["organization:read"],
};

export function roleHasOrganizationPermission(
  role: OrganizationRole,
  permission: OrganizationPermission,
): boolean {
  return rolePermissions[role].includes(permission);
}

export function isOrdinaryOrganizationRole(
  role: OrganizationRole,
): role is OrdinaryOrganizationRole {
  return (ordinaryOrganizationRoles as readonly OrganizationRole[]).includes(
    role,
  );
}

export function isOrganizationRole(value: unknown): value is OrganizationRole {
  return (
    typeof value === "string" &&
    (organizationRoles as readonly string[]).includes(value)
  );
}
