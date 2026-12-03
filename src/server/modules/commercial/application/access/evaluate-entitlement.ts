import {
  type EntitlementDecision,
  resolveEntitlement,
} from "../../domain/entitlement-grant/entitlement-grant";

export interface CurrentEntitlementReader {
  findCurrentForUser(
    input: Readonly<{ userId: string; at: Date }>,
  ): Promise<
    readonly import("../../domain/entitlement-grant/entitlement-grant").EntitlementGrant[]
  >;
}

export async function evaluateEntitlement(
  input: Readonly<{
    userId: string;
    capability: string;
    at: Date;
  }>,
  dependencies: Readonly<{ grants: CurrentEntitlementReader }>,
): Promise<EntitlementDecision> {
  const grants = await dependencies.grants.findCurrentForUser({
    userId: input.userId,
    at: input.at,
  });
  return resolveEntitlement({ ...input, grants });
}
