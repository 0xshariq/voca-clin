import type { UserStatus } from "./user-status";

export type InternalUser = Readonly<{
  id: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}>;

export function createInternalUser(input: InternalUser): InternalUser {
  if (!input.id.trim() || input.id.length > 128) {
    throw new Error(
      "Internal user IDs must be non-empty and at most 128 characters.",
    );
  }
  if (
    Number.isNaN(input.createdAt.getTime()) ||
    Number.isNaN(input.updatedAt.getTime()) ||
    input.updatedAt < input.createdAt
  ) {
    throw new Error("Internal user timestamps must be valid and ordered.");
  }

  return Object.freeze({ ...input });
}
