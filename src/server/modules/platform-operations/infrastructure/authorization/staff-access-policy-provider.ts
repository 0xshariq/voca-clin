import type {
  AccessDecision,
  AccessPolicyProvider,
} from "@/server/modules/identity-access/ports/access-policy-provider";
import {
  getEffectivePermissions,
  hasEffectivePermission,
} from "../../domain/staff-governance/effective-permissions";
import type { StaffPermissionCatalog } from "../../ports/staff-permission-policy";
import type { StaffRepository } from "../../ports/staff-repository";

export class StaffAccessPolicyProvider implements AccessPolicyProvider {
  constructor(
    private readonly repository: StaffRepository,
    private readonly catalog: StaffPermissionCatalog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async evaluate(
    input: Readonly<{ userId: string; permission: string; scope: string }>,
  ): Promise<AccessDecision> {
    if (!input.userId || !input.permission || !input.scope) {
      return { allowed: false, reason: "missing-identity" };
    }

    const staff = await this.repository.findByUserId(input.userId);
    if (!staff) {
      return { allowed: false, reason: "missing-identity" };
    }
    if (staff.status !== "active") {
      return { allowed: false, reason: "inactive-user" };
    }

    const rolePermissions = new Map(
      await Promise.all(
        staff.roles.map(
          async (role) =>
            [role, await this.catalog.getRolePermissions(role)] as const,
        ),
      ),
    );
    const permissions = getEffectivePermissions({
      roles: staff.roles,
      rolePermissions,
      grants: await this.repository.listGrants(input.userId),
      restrictions: await this.repository.listRestrictions(input.userId),
      at: this.now(),
    });

    const allowed = hasEffectivePermission(permissions, {
      code: input.permission,
      scope: input.scope,
    });
    return { allowed, reason: allowed ? "granted" : "permission-denied" };
  }
}
