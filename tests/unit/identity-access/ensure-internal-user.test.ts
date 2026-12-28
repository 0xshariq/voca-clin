import { describe, expect, it } from "vitest";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import type { AuthIdentity } from "@/server/modules/identity-access/domain/auth-identity/auth-identity";
import {
  IdentityMappingConflictError,
  IdentitySubjectDeletedError,
} from "@/server/modules/identity-access/domain/errors/identity-error";
import type { InternalUser } from "@/server/modules/identity-access/domain/user/user";
import { createInternalUser } from "@/server/modules/identity-access/domain/user/user";
import type {
  IdentityRepositories,
  IdentityUnitOfWork,
} from "@/server/modules/identity-access/ports/identity-unit-of-work";

class InMemoryIdentityUnitOfWork implements IdentityUnitOfWork {
  private readonly users = new Map<string, InternalUser>();
  private readonly identities = new Map<string, AuthIdentity>();
  private readonly deletedSubjects = new Set<string>();
  private tail: Promise<void> = Promise.resolve();

  async findIdentity(
    provider: "clerk",
    subjectId: string,
  ): Promise<string | null> {
    return this.identities.get(`${provider}:${subjectId}`)?.userId ?? null;
  }

  async findUser(userId: string): Promise<InternalUser | null> {
    return this.users.get(userId) ?? null;
  }

  async isIdentityDeleted(_provider: "clerk", subjectId: string) {
    return this.deletedSubjects.has(subjectId);
  }

  async deactivateByIdentity(_provider: "clerk", subjectId: string, _at: Date) {
    this.deletedSubjects.add(subjectId);
  }

  async transact<T>(
    work: (repositories: IdentityRepositories) => Promise<T>,
  ): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    try {
      return await work({
        users: {
          findById: async (userId) => this.users.get(userId) ?? null,
          create: async (user) => {
            this.users.set(user.id, user);
          },
          updateStatus: async (userId, status, updatedAt) => {
            const user = this.users.get(userId);
            if (!user) throw new Error("Missing user");
            const updated = createInternalUser({ ...user, status, updatedAt });
            this.users.set(userId, updated);
            return updated;
          },
        },
        identities: {
          findByProviderSubject: async (provider, subjectId) =>
            this.identities.get(`${provider}:${subjectId}`) ?? null,
          findByUserId: async (userId) =>
            [...this.identities.values()].find(
              (identity) => identity.userId === userId,
            ) ?? null,
          create: async (identity) => {
            const key = `${identity.provider}:${identity.subjectId}`;
            if (this.identities.has(key))
              throw new IdentityMappingConflictError();
            this.identities.set(key, identity);
          },
        },
        subjectStates: {
          isDeleted: async (_provider, subjectId) =>
            this.deletedSubjects.has(subjectId),
          ensureActive: async (_provider, subjectId) =>
            !this.deletedSubjects.has(subjectId),
          markDeleted: async (_provider, subjectId) => {
            this.deletedSubjects.add(subjectId);
          },
        },
      });
    } finally {
      release();
    }
  }

  countUsers() {
    return this.users.size;
  }
  countIdentities() {
    return this.identities.size;
  }
}

describe("ensureInternalUser", () => {
  it("does not provision a subject after its deletion was recorded", async () => {
    const unitOfWork = new InMemoryIdentityUnitOfWork();
    const input = { provider: "clerk" as const, subjectId: "deleted_user_1" };

    await unitOfWork.deactivateByIdentity("clerk", input.subjectId, new Date());

    await expect(
      ensureInternalUser(input, { unitOfWork }),
    ).rejects.toBeInstanceOf(IdentitySubjectDeletedError);
    expect(unitOfWork.countUsers()).toBe(0);
    expect(unitOfWork.countIdentities()).toBe(0);
  });

  it("returns the winner when an identity mapping conflict is readable", async () => {
    const winner = createInternalUser({
      id: "internal_winner_1",
      status: "active",
      createdAt: new Date("2026-11-30T10:00:00.000Z"),
      updatedAt: new Date("2026-11-30T10:00:00.000Z"),
    });
    let lookupCount = 0;
    const unitOfWork = {
      isIdentityDeleted: async () => false,
      findIdentity: async () => {
        lookupCount += 1;
        return lookupCount === 1 ? null : winner.id;
      },
      findUser: async () => winner,
      deactivateByIdentity: async () => undefined,
      transact: async () => {
        throw new IdentityMappingConflictError();
      },
    } as unknown as IdentityUnitOfWork;

    await expect(
      ensureInternalUser(
        { provider: "clerk", subjectId: "conflicting_subject_1" },
        { unitOfWork },
      ),
    ).resolves.toEqual({ userId: winner.id, status: winner.status });
  });

  it("propagates an identity conflict when no winner can be read", async () => {
    const conflict = new IdentityMappingConflictError();
    const unitOfWork = {
      isIdentityDeleted: async () => false,
      findIdentity: async () => null,
      findUser: async () => null,
      deactivateByIdentity: async () => undefined,
      transact: async () => {
        throw conflict;
      },
    } as unknown as IdentityUnitOfWork;

    await expect(
      ensureInternalUser(
        { provider: "clerk", subjectId: "unreadable_winner_1" },
        { unitOfWork },
      ),
    ).rejects.toBe(conflict);
  });

  it("propagates non-conflict transaction failures", async () => {
    const failure = new Error("database unavailable");
    const unitOfWork = {
      isIdentityDeleted: async () => false,
      findIdentity: async () => null,
      findUser: async () => null,
      deactivateByIdentity: async () => undefined,
      transact: async () => {
        throw failure;
      },
    } as unknown as IdentityUnitOfWork;

    await expect(
      ensureInternalUser(
        { provider: "clerk", subjectId: "transaction_failure_1" },
        { unitOfWork },
      ),
    ).rejects.toBe(failure);
  });

  it("converges concurrent provisioning onto one internal identity", async () => {
    const unitOfWork = new InMemoryIdentityUnitOfWork();
    const input = { provider: "clerk" as const, subjectId: "user_external_1" };

    const [first, second] = await Promise.all([
      ensureInternalUser(input, { unitOfWork }),
      ensureInternalUser(input, { unitOfWork }),
    ]);

    expect(first.userId).toBe(second.userId);
    expect(unitOfWork.countUsers()).toBe(1);
    expect(unitOfWork.countIdentities()).toBe(1);
  });
});
