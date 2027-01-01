import "server-only";

import { connection } from "next/server";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import {
  evaluateStaffAccess,
  type StaffAccessOutcome,
} from "@/server/modules/identity-access";
import { MeaningfulActivityMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/meaningful-activity-mongo-repository";
import {
  getStaffPermissionDefinition,
  resolveStaffCapabilities,
  type ScopedPermission,
  StaffAccessPolicyProvider,
  type StaffMember,
  StaffMongoRepository,
  type StaffPermissionCode,
  StaticStaffPermissionCatalog,
} from "@/server/modules/platform-operations";
import { getIdentityAccessRuntime } from "./identity-access";

export type CurrentStaffContext = Readonly<{
  outcome: StaffAccessOutcome;
  staff: StaffMember | null;
  permissions: readonly ScopedPermission[];
}>;

/**
 * Server-side staff authorization for Platform Operations pages and actions.
 * Navigation visibility never substitutes for this evaluation.
 */
export async function evaluateCurrentStaffAccess(
  permission: StaffPermissionCode,
  options: Readonly<{ sensitive?: boolean }> = {},
): Promise<CurrentStaffContext> {
  // Session evaluation and MongoDB reads require an incoming request.
  await connection();
  const database = await getDatabase();
  const [identity, staffRepository, activityRepository] = await Promise.all([
    getIdentityAccessRuntime(),
    Promise.resolve(new StaffMongoRepository(database)),
    Promise.resolve(new MeaningfulActivityMongoRepository(database)),
  ]);
  const catalog = new StaticStaffPermissionCatalog();
  const definition = getStaffPermissionDefinition(permission);
  const outcome = await evaluateStaffAccess(
    {
      permission: definition.code,
      scope: definition.scope,
      capability: definition.capability,
      sensitive: options.sensitive,
    },
    {
      authenticationProvider: identity.authenticationProvider,
      unitOfWork: identity.unitOfWork,
      accessPolicyProvider: new StaffAccessPolicyProvider(
        staffRepository,
        catalog,
      ),
      meaningfulActivityRepository: activityRepository,
    },
  );
  if (outcome.status !== "authorized") {
    return { outcome, staff: null, permissions: [] };
  }
  const resolved = await resolveStaffCapabilities(outcome.actor.userId, {
    staff: staffRepository,
    catalog,
  });
  return {
    outcome,
    staff: resolved.staff,
    permissions: resolved.permissions,
  };
}

export function staffHasCapability(
  context: Pick<CurrentStaffContext, "permissions">,
  code: StaffPermissionCode,
): boolean {
  return context.permissions.some((permission) => permission.code === code);
}
