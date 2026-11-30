export type AccessCapability = "read" | "write" | "approve" | "manage-access";

export type AccessDecision = Readonly<{
  allowed: boolean;
  reason:
    | "granted"
    | "missing-identity"
    | "inactive-user"
    | "mfa-required"
    | "permission-denied";
}>;

export interface AccessPolicyProvider {
  evaluate(
    input: Readonly<{
      userId: string;
      permission: string;
      scope: string;
      capability: AccessCapability;
      secondFactorVerified: boolean;
    }>,
  ): Promise<AccessDecision>;
}
