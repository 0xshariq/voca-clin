import type { AccessCapability } from "../../../identity-access/ports/access-policy-provider";
import type { StaffRole } from "./staff-role";

export type PermissionCapability = AccessCapability;
export type ScopedPermission = Readonly<{
  code: string;
  scope: string;
  capability: PermissionCapability;
}>;
export type PermissionGrant = ScopedPermission &
  Readonly<{ expiresAt: Date | null }>;
export type PermissionRestriction = ScopedPermission &
  Readonly<{ expiresAt: Date | null }>;

export type EffectivePermissionsInput = Readonly<{
  roles: readonly StaffRole[];
  rolePermissions: ReadonlyMap<StaffRole, readonly ScopedPermission[]>;
  grants: readonly PermissionGrant[];
  restrictions: readonly PermissionRestriction[];
  at: Date;
}>;

export function getEffectivePermissions(
  input: EffectivePermissionsInput,
): readonly ScopedPermission[] {
  if (Number.isNaN(input.at.getTime())) {
    throw new Error("Permission evaluation requires a valid evaluation time.");
  }

  const permissions = new Map<string, ScopedPermission>();
  for (const role of input.roles) {
    for (const permission of input.rolePermissions.get(role) ?? []) {
      if (isAllowedForRole(role, permission)) {
        permissions.set(permissionKey(permission), permission);
      }
    }
  }

  for (const grant of input.grants) {
    if (
      isCurrent(grant.expiresAt, input.at) &&
      isAllowedForRoles(input.roles, grant)
    ) {
      permissions.set(permissionKey(grant), {
        code: grant.code,
        scope: grant.scope,
        capability: grant.capability,
      });
    }
  }

  for (const restriction of input.restrictions) {
    if (isCurrent(restriction.expiresAt, input.at)) {
      permissions.delete(permissionKey(restriction));
    }
  }

  return [...permissions.values()].sort((left, right) =>
    permissionKey(left).localeCompare(permissionKey(right)),
  );
}

export function hasEffectivePermission(
  permissions: readonly ScopedPermission[],
  required: Readonly<{
    code: string;
    scope: string;
    capability: PermissionCapability;
  }>,
): boolean {
  return permissions.some(
    (permission) =>
      permission.code === required.code &&
      permission.scope === required.scope &&
      permission.capability === required.capability,
  );
}

function isAllowedForRoles(
  roles: readonly StaffRole[],
  permission: ScopedPermission,
): boolean {
  return roles.some((role) => isAllowedForRole(role, permission));
}

/**
 * Auditor is read-only for every operational capability. The separately
 * approved oversight operations (finding/corrective-action verification and
 * emergency-access retrospective review) are the only non-read capabilities
 * the Auditor role may hold, and they can never be issued as individual
 * grants because reviewer designation requires a privileged role.
 */
export const auditorOversightCapabilityCodes: readonly string[] = [
  "audit.findings.manage",
  "audit.corrective.verify",
  "emergency_access.review",
];

function isAllowedForRole(
  role: StaffRole,
  permission: ScopedPermission,
): boolean {
  if (permission.code === "reviewer_qualifications.manage")
    return (
      (role === "platform_owner" || role === "platform_administrator") &&
      permission.scope === "platform" &&
      permission.capability === "write"
    );
  if (role !== "auditor") return true;
  return (
    permission.capability === "read" ||
    auditorOversightCapabilityCodes.includes(permission.code)
  );
}

function isCurrent(expiresAt: Date | null, at: Date): boolean {
  return expiresAt === null || expiresAt.getTime() > at.getTime();
}

function permissionKey(
  permission: Pick<ScopedPermission, "code" | "scope" | "capability">,
): string {
  return `${permission.code}\u0000${permission.scope}\u0000${permission.capability}`;
}
