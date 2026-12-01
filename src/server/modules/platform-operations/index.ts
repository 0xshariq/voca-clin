export type {
  PermissionCapability,
  PermissionGrant,
  PermissionRestriction,
  ScopedPermission,
} from "./domain/staff-governance/effective-permissions";
export {
  getEffectivePermissions,
  hasEffectivePermission,
} from "./domain/staff-governance/effective-permissions";
export {
  createStaffMember,
  type StaffMember,
} from "./domain/staff-governance/staff-member";
export {
  isStaffRole,
  type StaffRole,
  type StaffStatus,
  staffRoles,
} from "./domain/staff-governance/staff-role";
export { StaffAccessPolicyProvider } from "./infrastructure/authorization/staff-access-policy-provider";
export { platformOperationsMigrations } from "./infrastructure/persistence/mongodb/migrations";
export { StaffMongoRepository } from "./infrastructure/persistence/mongodb/staff-mongo-repository";
export type { StaffPermissionCatalog } from "./ports/staff-permission-policy";
export type { StaffRepository } from "./ports/staff-repository";
