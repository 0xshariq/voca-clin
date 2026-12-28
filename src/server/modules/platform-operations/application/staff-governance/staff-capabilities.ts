import {
  getEffectivePermissions,
  type ScopedPermission,
} from "../../domain/staff-governance/effective-permissions";
import type { StaffMember } from "../../domain/staff-governance/staff-member";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffRepository } from "../../ports/staff-repository";

export type ResolvedStaffCapabilities = Readonly<{
  staff: StaffMember | null;
  permissions: readonly ScopedPermission[];
  capabilityCodes: readonly string[];
}>;

/**
 * Resolves the effective, non-expired capabilities for an individual staff
 * identity through the same composition engine used for authorization:
 * role permissions, active individual grants, then overriding restrictions.
 */
export async function resolveStaffCapabilities(
  userId: string,
  dependencies: Readonly<{
    staff: StaffRepository;
    catalog: StaffPermissionCatalog;
    at?: Date;
  }>,
): Promise<ResolvedStaffCapabilities> {
  const staff = await dependencies.staff.findByUserId(userId);
  if (!staff || staff.status !== "active") {
    return Object.freeze({
      staff,
      permissions: Object.freeze([]),
      capabilityCodes: Object.freeze([]),
    });
  }
  const rolePermissions = new Map(
    await Promise.all(
      staff.roles.map(
        async (role) =>
          [role, await dependencies.catalog.getRolePermissions(role)] as const,
      ),
    ),
  );
  const permissions = getEffectivePermissions({
    roles: staff.roles,
    rolePermissions,
    grants: await dependencies.staff.listGrants(userId),
    restrictions: await dependencies.staff.listRestrictions(userId),
    at: dependencies.at ?? new Date(),
  });
  const capabilityCodes = [...new Set(permissions.map((p) => p.code))];
  return Object.freeze({
    staff,
    permissions,
    capabilityCodes: Object.freeze(capabilityCodes),
  });
}
