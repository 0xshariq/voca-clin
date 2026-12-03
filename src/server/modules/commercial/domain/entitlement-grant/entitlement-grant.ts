export type GrantSource = Readonly<
  | { kind: "personal"; userId: string }
  | { kind: "organization"; organizationId: string }
>;

export type EntitlementGrant = Readonly<{
  id: string;
  subjectUserId: string;
  source: GrantSource;
  capabilities: readonly string[];
  startsAt: Date;
  endsAt: Date | null;
  revokedAt: Date | null;
}>;

export type EntitlementDecision = Readonly<{
  allowed: boolean;
  grants: readonly EntitlementGrant[];
}>;

export function resolveEntitlement(
  input: Readonly<{
    userId: string;
    capability: string;
    at: Date;
    grants: readonly EntitlementGrant[];
  }>,
): EntitlementDecision {
  const grants = input.grants.filter((grant) => {
    const belongsToSubject = grant.subjectUserId === input.userId;
    const current =
      grant.revokedAt === null &&
      grant.startsAt <= input.at &&
      (grant.endsAt === null || grant.endsAt > input.at);
    return (
      belongsToSubject &&
      current &&
      grant.capabilities.includes(input.capability)
    );
  });
  return Object.freeze({
    allowed: grants.length > 0,
    grants: Object.freeze(grants),
  });
}
