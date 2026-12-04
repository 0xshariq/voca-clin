import { createEntitlementGrant } from "../../domain/entitlement-grant/create-entitlement-grant";
import type {
  EntitlementGrant,
  GrantSource,
} from "../../domain/entitlement-grant/entitlement-grant";

export async function grantEntitlement(
  input: Readonly<{
    id: string;
    subjectUserId: string;
    source: GrantSource;
    capabilities: readonly string[];
    startsAt: Date;
    endsAt?: Date | null;
  }>,
  dependencies: Readonly<{
    grants: { create(grant: EntitlementGrant): Promise<void> };
  }>,
): Promise<EntitlementGrant> {
  const grant = createEntitlementGrant(input);
  await dependencies.grants.create(grant);
  return grant;
}
