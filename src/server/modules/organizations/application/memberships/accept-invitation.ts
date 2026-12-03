export async function acceptOrganizationMemberInvitation(
  input: Readonly<{
    token: string;
    verifiedEmails: readonly string[];
    userId: string;
    at: Date;
  }>,
  dependencies: Readonly<{
    digestToken(token: string): string;
    acceptance: {
      accept(input: {
        tokenDigest: string;
        verifiedEmails: readonly string[];
        userId: string;
        at: Date;
      }): Promise<void>;
    };
  }>,
): Promise<void> {
  await dependencies.acceptance.accept({
    tokenDigest: dependencies.digestToken(input.token),
    verifiedEmails: input.verifiedEmails,
    userId: input.userId,
    at: input.at,
  });
}
