import { describe, expect, it } from "vitest";
import { ensureInternalUser } from "@/server/modules/identity-access/application/identity/ensure-internal-user";
import type { AuthIdentity } from "@/server/modules/identity-access/domain/auth-identity/auth-identity";
import { IdentityMappingConflictError } from "@/server/modules/identity-access/domain/errors/identity-error";
import type { InternalUser } from "@/server/modules/identity-access/domain/user/user";
import { createInternalUser } from "@/server/modules/identity-access/domain/user/user";
import type {
  IdentityRepositories,
  IdentityUnitOfWork,
} from "@/server/modules/identity-access/ports/identity-unit-of-work";

class InMemoryIdentityUnitOfWork implements IdentityUnitOfWork {
  private readonly users = new Map<string, InternalUser>();
  private readonly identities = new Map<string, AuthIdentity>();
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

  async deactivateByIdentity() {}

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
          create: async (identity) => {
            const key = `${identity.provider}:${identity.subjectId}`;
            if (this.identities.has(key))
              throw new IdentityMappingConflictError();
            this.identities.set(key, identity);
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
