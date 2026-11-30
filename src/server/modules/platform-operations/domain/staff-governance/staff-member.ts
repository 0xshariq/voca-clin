import { isStaffRole, type StaffRole, type StaffStatus } from "./staff-role";

export type StaffMember = Readonly<{
  id: string;
  userId: string;
  status: StaffStatus;
  roles: readonly StaffRole[];
  createdAt: Date;
  updatedAt: Date;
}>;

export function createStaffMember(input: StaffMember): StaffMember {
  if (!input.id.trim() || !input.userId.trim()) {
    throw new Error("Staff and internal user IDs must be non-empty.");
  }
  if (
    !Array.isArray(input.roles) ||
    input.roles.some((role) => !isStaffRole(role))
  ) {
    throw new Error("A staff member cannot have an unknown role.");
  }
  if (new Set(input.roles).size !== input.roles.length) {
    throw new Error("A staff member cannot have duplicate roles.");
  }
  if (
    Number.isNaN(input.createdAt.getTime()) ||
    Number.isNaN(input.updatedAt.getTime()) ||
    input.updatedAt < input.createdAt
  ) {
    throw new Error("Staff member timestamps must be valid and ordered.");
  }

  return Object.freeze({ ...input, roles: Object.freeze([...input.roles]) });
}
