import { describe, expect, it, vi } from "vitest";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access/application/identity/resolve-authenticated-actor";
import type {
  AuthenticationProvider,
  VerifiedProviderIdentity,
} from "@/server/modules/identity-access/ports/authentication-provider";
import type { IdentityUnitOfWork } from "@/server/modules/identity-access/ports/identity-unit-of-work";

const identity = { provider: "clerk" as const, subjectId: "clerk_user_1" };

function createDependencies(
  unitOfWork: Partial<IdentityUnitOfWork>,
  currentIdentity: VerifiedProviderIdentity | null = identity,
) {
  return {
    authenticationProvider: {
      getCurrentIdentity: vi.fn().mockResolvedValue(currentIdentity),
    } as unknown as AuthenticationProvider,
    unitOfWork: unitOfWork as IdentityUnitOfWork,
  };
}

describe("resolveAuthenticatedActor", () => {
  it("returns null when no external identity exists", async () => {
    const dependencies = createDependencies({}, null);

    await expect(resolveAuthenticatedActor(dependencies)).resolves.toBeNull();
  });

  it("returns null for a deleted subject", async () => {
    const dependencies = createDependencies({
      isIdentityDeleted: vi.fn().mockResolvedValue(true),
    });

    await expect(resolveAuthenticatedActor(dependencies)).resolves.toBeNull();
  });

  it("propagates the provider's second-factor assurance for an active actor", async () => {
    const dependencies = createDependencies(
      {
        isIdentityDeleted: vi.fn().mockResolvedValue(false),
        findIdentity: vi.fn().mockResolvedValue("internal_user_1"),
        findUser: vi.fn().mockResolvedValue({
          id: "internal_user_1",
          status: "active",
        }),
      },
      { ...identity, secondFactorVerified: true },
    );

    await expect(resolveAuthenticatedActor(dependencies)).resolves.toEqual({
      userId: "internal_user_1",
      status: "active",
      secondFactorVerified: true,
    });
  });

  it("returns null for an existing non-active user", async () => {
    const dependencies = createDependencies({
      isIdentityDeleted: vi.fn().mockResolvedValue(false),
      findIdentity: vi.fn().mockResolvedValue("internal_user_1"),
      findUser: vi.fn().mockResolvedValue({
        id: "internal_user_1",
        status: "suspended",
      }),
    });

    await expect(resolveAuthenticatedActor(dependencies)).resolves.toBeNull();
  });

  it("rethrows errors other than a deleted-subject result", async () => {
    const failure = new Error("database unavailable");
    const dependencies = createDependencies({
      isIdentityDeleted: vi.fn().mockResolvedValue(false),
      findIdentity: vi.fn().mockResolvedValue(null),
      transact: vi.fn().mockRejectedValue(failure),
    });

    await expect(resolveAuthenticatedActor(dependencies)).rejects.toBe(failure);
  });
});
