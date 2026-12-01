export const staffRoles = [
  "platform_owner",
  "platform_administrator",
  "trust_safety_officer",
  "content_academic_administrator",
  "support_specialist",
  "auditor",
  "operations_analyst",
] as const;

export type StaffRole = (typeof staffRoles)[number];
export type StaffStatus = "pending" | "active" | "suspended" | "revoked";

export function isStaffRole(value: string): value is StaffRole {
  return (staffRoles as readonly string[]).includes(value);
}
