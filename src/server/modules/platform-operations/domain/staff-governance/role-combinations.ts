import type { StaffRole } from "./staff-role";

export const operationalStaffRoles: readonly StaffRole[] = [
  "platform_owner",
  "platform_administrator",
  "trust_safety_officer",
  "content_academic_administrator",
  "support_specialist",
  "operations_analyst",
];

export type RoleCombinationResult = Readonly<{
  allowed: boolean;
  conflicts: readonly string[];
}>;

/**
 * Auditor independence is absolute: it can never be combined with an
 * operational role. Other non-auditor roles combine when their permissions are
 * compatible; independence is still evaluated against the individual.
 */
export function evaluateRoleCombination(
  roles: readonly StaffRole[],
): RoleCombinationResult {
  const unique = [...new Set(roles)];
  if (unique.includes("auditor") && unique.length > 1) {
    return Object.freeze({
      allowed: false,
      conflicts: Object.freeze([
        "auditor: cannot be combined with any operational role",
      ]),
    });
  }
  return Object.freeze({ allowed: true, conflicts: Object.freeze([]) });
}

export function assertCompatibleRoleCombination(
  roles: readonly StaffRole[],
): void {
  const result = evaluateRoleCombination(roles);
  if (!result.allowed) {
    throw new RoleCombinationError(result.conflicts);
  }
}

export class RoleCombinationError extends Error {
  constructor(readonly conflicts: readonly string[]) {
    super(`Prohibited staff role combination: ${conflicts.join("; ")}`);
    this.name = "RoleCombinationError";
  }
}

export function isPrivilegedStaffRole(role: StaffRole): boolean {
  return role === "platform_owner" || role === "platform_administrator";
}

export function hasPrivilegedStaffRole(roles: readonly StaffRole[]): boolean {
  return roles.some(isPrivilegedStaffRole);
}
