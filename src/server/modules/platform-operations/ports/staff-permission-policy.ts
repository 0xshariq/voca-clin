import type { ScopedPermission } from "../domain/staff-governance/effective-permissions";
import type { StaffRole } from "../domain/staff-governance/staff-role";

export interface StaffPermissionCatalog {
  getRolePermissions(role: StaffRole): Promise<readonly ScopedPermission[]>;
}
