import { describe, expect, it } from "vitest";
import {
  evaluateStaffAccess,
  type StaffAccessDependencies,
} from "@/server/modules/identity-access/application/authorization/evaluate-staff-access";
import type {
  AuthenticationProvider,
  VerifiedProviderIdentity,
} from "@/server/modules/identity-access/ports/authentication-provider";
import type { IdentityUnitOfWork } from "@/server/modules/identity-access/ports/identity-unit-of-work";

const minute = 60 * 1000;
const now = new Date("2026-12-28T12:00:00.000Z");

const request = {
  permission: "staff.manage",
  scope: "platform",
  capability: "manage-access" as const,
};

function createDependencies(options: {
  identity: VerifiedProviderIdentity;
  lastMeaningfulAt?: Date;
}): StaffAccessDependencies {
  const authenticationProvider: AuthenticationProvider = {
    async getCurrentIdentity() {
      return options.identity;
    },
  };
  const unitOfWork = {
    isIdentityDeleted: async () => false,
    findIdentity: async () => "user-1",
    findUser: async () => ({ id: "user-1", status: "active" }),
  } as unknown as IdentityUnitOfWork;
  return {
    authenticationProvider,
    unitOfWork,
    accessPolicyProvider: {
      async evaluate() {
        return { allowed: true, reason: "granted" };
      },
    },
    meaningfulActivityRepository: {
      async record() {
        throw new Error("not used by the access gate");
      },
      async find({ sessionId }) {
        if (!options.lastMeaningfulAt || sessionId !== "sess_1") {
          return null;
        }
        return {
          userId: "user-1",
          sessionId,
          lastMeaningfulAt: options.lastMeaningfulAt,
        };
      },
    },
    now: () => now,
  };
}

const staffIdentity = (
  overrides: Partial<VerifiedProviderIdentity> = {},
): VerifiedProviderIdentity => ({
  provider: "clerk",
  subjectId: "clerk_user_1",
  secondFactorVerified: true,
  sessionId: "sess_1",
  sessionStartedAt: new Date(now.getTime() - 20 * minute),
  ...overrides,
});

describe("staff access session gate", () => {
  it("authorizes a session kept alive by recorded meaningful activity", async () => {
    const outcome = await evaluateStaffAccess(
      request,
      createDependencies({
        identity: staffIdentity(),
        lastMeaningfulAt: new Date(now.getTime() - minute),
      }),
    );
    expect(outcome.status).toBe("authorized");
  });

  it("expires an idle session after the 15-minute inactivity limit", async () => {
    const outcome = await evaluateStaffAccess(
      request,
      createDependencies({ identity: staffIdentity() }),
    );
    expect(outcome.status).toBe("session-expired");
  });

  it("does not extend the 12-hour absolute deadline with fresh activity", async () => {
    const outcome = await evaluateStaffAccess(
      request,
      createDependencies({
        identity: staffIdentity({
          sessionStartedAt: new Date(now.getTime() - 13 * 60 * minute),
        }),
        lastMeaningfulAt: new Date(now.getTime() - minute),
      }),
    );
    expect(outcome.status).toBe("session-expired");
  });

  it("fails closed when the session start or session identity is unavailable", async () => {
    const withoutStart = await evaluateStaffAccess(
      request,
      createDependencies({
        identity: staffIdentity({ sessionStartedAt: undefined }),
        lastMeaningfulAt: new Date(now.getTime() - minute),
      }),
    );
    expect(withoutStart.status).toBe("session-expired");

    const withoutSessionId = await evaluateStaffAccess(
      request,
      createDependencies({
        identity: staffIdentity({ sessionId: undefined }),
        lastMeaningfulAt: new Date(now.getTime() - minute),
      }),
    );
    expect(withoutSessionId.status).toBe("session-expired");
  });
});
