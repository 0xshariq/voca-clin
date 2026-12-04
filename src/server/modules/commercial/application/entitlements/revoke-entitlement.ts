export async function revokeEntitlement(
  input: Readonly<{
    grantId: string;
    subjectUserId: string;
    at: Date;
  }>,
  dependencies: Readonly<{
    grants: {
      revoke(input: {
        grantId: string;
        subjectUserId: string;
        at: Date;
      }): Promise<boolean>;
    };
  }>,
): Promise<boolean> {
  if (
    !input.grantId.trim() ||
    !input.subjectUserId.trim() ||
    Number.isNaN(input.at.getTime())
  ) {
    throw new Error(
      "A grant, subject, and valid revocation time are required.",
    );
  }
  return dependencies.grants.revoke(input);
}
