import type { ScopedPermission } from "../../domain/staff-governance/effective-permissions";
import {
  getRolePermissions,
  type StaffPermissionCode,
  staffRolePermissions,
} from "../../domain/staff-governance/permission-catalog";
import type { StaffRole } from "../../domain/staff-governance/staff-role";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";

/**
 * The approved seven-role permission baseline. Every role is a finite list of
 * explicit capabilities; nothing is implicitly granted.
 */
export class StaticStaffPermissionCatalog implements StaffPermissionCatalog {
  async getRolePermissions(
    role: StaffRole,
  ): Promise<readonly ScopedPermission[]> {
    return getRolePermissions(role);
  }
}

export function getCapabilityCodesForRoles(
  roles: readonly StaffRole[],
): readonly string[] {
  const codes = new Set<string>();
  for (const role of roles) {
    for (const code of staffRolePermissions[role]) {
      codes.add(code as StaffPermissionCode);
    }
  }
  return [...codes];
}
