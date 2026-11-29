export type AccessDecision = Readonly<{
  allowed: boolean;
  reason:
    | "granted"
    | "missing-identity"
    | "inactive-user"
    | "permission-denied";
}>;

export interface AccessPolicyProvider {
  evaluate(
    input: Readonly<{ userId: string; permission: string; scope: string }>,
  ): Promise<AccessDecision>;
}
