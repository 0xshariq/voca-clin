import { randomUUID } from "node:crypto";
import type { AuthenticationProviderId } from "../../domain/auth-identity/auth-identity";
import { createAuthIdentity } from "../../domain/auth-identity/auth-identity";
import {
  IdentityInvariantError,
  IdentityMappingConflictError,
  IdentitySubjectDeletedError,
} from "../../domain/errors/identity-error";
import { createInternalUser } from "../../domain/user/user";
import type { IdentityUnitOfWork } from "../../ports/identity-unit-of-work";

export type EnsureInternalUser = Readonly<{
  userId: string;
  status: "active" | "suspended" | "deactivated";
}>;

export async function ensureInternalUser(
  input: Readonly<{ provider: AuthenticationProviderId; subjectId: string }>,
  dependencies: Readonly<{ unitOfWork: IdentityUnitOfWork; now?: () => Date }>,
): Promise<EnsureInternalUser> {
  const subjectId = input.subjectId.trim();
  if (!subjectId) {
    throw new IdentityInvariantError(
      "A verified provider subject is required.",
    );
  }

  if (
    await dependencies.unitOfWork.isIdentityDeleted(input.provider, subjectId)
  ) {
    throw new IdentitySubjectDeletedError();
  }

  const existingUserId = await dependencies.unitOfWork.findIdentity(
    input.provider,
    subjectId,
  );
  if (existingUserId) {
    return requireActiveIdentity(existingUserId, dependencies.unitOfWork);
  }

  const now = dependencies.now?.() ?? new Date();
  const userId = randomUUID();
  const user = createInternalUser({
    id: userId,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  const identity = createAuthIdentity({
    id: randomUUID(),
    provider: input.provider,
    subjectId,
    userId,
    createdAt: now,
  });

  try {
    return await dependencies.unitOfWork.transact(
      async ({ users, identities, subjectStates }) => {
        if (!(await subjectStates.ensureActive(input.provider, subjectId))) {
          throw new IdentitySubjectDeletedError();
        }

        const transactionWinner = await identities.findByProviderSubject(
          input.provider,
          subjectId,
        );
        if (transactionWinner) {
          const existing = await users.findById(transactionWinner.userId);
          if (!existing) {
            throw new IdentityInvariantError(
              "An authentication identity references a missing internal user.",
            );
          }
          return { userId: existing.id, status: existing.status };
        }

        await users.create(user);
        await identities.create(identity);
        return { userId: user.id, status: user.status };
      },
    );
  } catch (error) {
    if (!(error instanceof IdentityMappingConflictError)) {
      throw error;
    }

    const winnerId = await dependencies.unitOfWork.findIdentity(
      input.provider,
      subjectId,
    );
    if (!winnerId) {
      throw error;
    }
    return requireActiveIdentity(winnerId, dependencies.unitOfWork);
  }
}

async function requireActiveIdentity(
  userId: string,
  unitOfWork: IdentityUnitOfWork,
): Promise<EnsureInternalUser> {
  const user = await unitOfWork.findUser(userId);
  if (!user) {
    throw new IdentityInvariantError(
      "An authentication identity references a missing internal user.",
    );
  }
  return { userId: user.id, status: user.status };
}
