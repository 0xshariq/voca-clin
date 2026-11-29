import type {
  PermissionGrant,
  PermissionRestriction,
} from "../domain/staff-governance/effective-permissions";
import type { StaffMember } from "../domain/staff-governance/staff-member";

export interface StaffRepository {
  findByUserId(userId: string): Promise<StaffMember | null>;
  listGrants(userId: string): Promise<readonly PermissionGrant[]>;
  listRestrictions(userId: string): Promise<readonly PermissionRestriction[]>;
}
