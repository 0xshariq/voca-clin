import { describe, expect, it } from "vitest";
import {
  acceptOrganizationMemberInvitation,
  createOrganizationInvitation,
  createOrganizationMembership,
  type OrganizationRole,
} from "@/server/modules/organizations";

const at = new Date("2026-12-27T06:00:00.000Z");

type Invitation = ReturnType<typeof createOrganizationInvitation>;
type Membership = ReturnType<typeof createOrganizationMembership>;

/**
 * In-memory acceptance gateway implementing the organization persistence
 * contract: a unique (organizationId, userId) membership, an organization
 * revision guard that serializes concurrent acceptance, and accepted-membership
 * counting with no implicit seat limit (SPEC-09 remains unresolved).
 */
function createAcceptanceGateway(options?: { seatCap?: number | null }) {
  const invitations = new Map<string, Invitation>();
  const memberships = new Map<string, Membership>();
  let membershipRevision = 0;
  let queue: Promise<unknown> = Promise.resolve();

  const serialize = <T>(operation: () => Promise<T>): Promise<T> => {
    const next = queue.then(operation, operation);
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  return {
    invitations,
    memberships,
    countAcceptedMemberships: () =>
      [...memberships.values()].filter(
        (membership) => membership.status === "active",
      ).length,
    addInvitation: (invitation: Invitation) =>
      invitations.set(invitation.tokenDigest, invitation),
    acceptance: {
      accept: (input: {
        tokenDigest: string;
        verifiedEmails: readonly string[];
        userId: string;
        at: Date;
      }) =>
        serialize(async () => {
          const invitation = invitations.get(input.tokenDigest);
          if (!invitation) throw new Error("Invitation not found.");
          const key = `${invitation.organizationId}:${input.userId}`;
          const existing = memberships.get(key);
          if (existing?.status === "active") return;
          if (
            options?.seatCap != null &&
            [...memberships.values()].filter(
              (membership) => membership.status === "active",
            ).length >= options.seatCap
          ) {
            throw new Error("Organization capacity reached.");
          }
          const guard = membershipRevision;
          await Promise.resolve();
          if (guard !== membershipRevision) {
            throw new Error("Concurrent membership change; retry.");
          }
          membershipRevision += 1;
          memberships.set(
            key,
            createOrganizationMembership({
              id: `membership-${input.userId}`,
              organizationId: invitation.organizationId,
              userId: input.userId,
              roles: invitation.roles,
              joinedAt: input.at,
            }),
          );
        }),
    },
  };
}

function invite(
  user: string,
  roles: readonly OrganizationRole[] = ["learner"],
) {
  return createOrganizationInvitation({
    id: `invitation-${user}`,
    organizationId: "org-1",
    email: `${user}@example.test`,
    roles,
    tokenDigest: `digest-${user}`,
    createdByUserId: "owner-1",
    createdAt: at,
  });
}

describe("institution capacity concurrency", () => {
  it("accepts concurrent invitations consistently without an arbitrary seat limit", async () => {
    const gateway = createAcceptanceGateway();
    const users = Array.from({ length: 12 }, (_, index) => `learner-${index}`);
    for (const user of users) gateway.addInvitation(invite(user));
    await Promise.all(
      users.map((user) =>
        acceptOrganizationMemberInvitation(
          {
            token: `token-${user}`,
            verifiedEmails: [`${user}@example.test`],
            userId: user,
            at,
          },
          {
            digestToken: (token) => token.replace("token-", "digest-"),
            acceptance: gateway.acceptance,
          },
        ),
      ),
    );
    expect(gateway.countAcceptedMemberships()).toBe(users.length);
    expect(gateway.memberships.size).toBe(users.length);
  });

  it("prevents duplicate memberships for concurrent acceptance by the same user", async () => {
    const gateway = createAcceptanceGateway();
    gateway.addInvitation(invite("learner-dup"));
    await Promise.all(
      Array.from({ length: 5 }, () =>
        acceptOrganizationMemberInvitation(
          {
            token: "token-learner-dup",
            verifiedEmails: ["learner-dup@example.test"],
            userId: "learner-dup",
            at,
          },
          {
            digestToken: (token) => token.replace("token-", "digest-"),
            acceptance: gateway.acceptance,
          },
        ),
      ),
    );
    expect(gateway.countAcceptedMemberships()).toBe(1);
    expect(gateway.memberships.size).toBe(1);
  });

  it("enforces a configured cap when one is explicitly provided", async () => {
    const gateway = createAcceptanceGateway({ seatCap: 2 });
    for (const user of ["learner-a", "learner-b", "learner-c"]) {
      gateway.addInvitation(invite(user));
    }
    const results = await Promise.allSettled(
      ["learner-a", "learner-b", "learner-c"].map((user) =>
        acceptOrganizationMemberInvitation(
          {
            token: `token-${user}`,
            verifiedEmails: [`${user}@example.test`],
            userId: user,
            at,
          },
          {
            digestToken: (token) => token.replace("token-", "digest-"),
            acceptance: gateway.acceptance,
          },
        ),
      ),
    );
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(2);
    expect(gateway.countAcceptedMemberships()).toBe(2);
  });
});
