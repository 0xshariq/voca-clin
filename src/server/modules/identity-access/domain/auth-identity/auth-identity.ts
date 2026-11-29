export const authenticationProviders = ["clerk"] as const;
export type AuthenticationProviderId = (typeof authenticationProviders)[number];

export type AuthIdentity = Readonly<{
  id: string;
  provider: AuthenticationProviderId;
  subjectId: string;
  userId: string;
  createdAt: Date;
}>;

export function createAuthIdentity(input: AuthIdentity): AuthIdentity {
  if (!input.id.trim() || !input.userId.trim()) {
    throw new Error("Authentication identity IDs must be non-empty.");
  }
  if (!input.subjectId.trim() || input.subjectId.length > 255) {
    throw new Error(
      "Authentication provider subject IDs must be non-empty and bounded.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new Error("Authentication identity creation time must be valid.");
  }

  return Object.freeze({ ...input });
}
