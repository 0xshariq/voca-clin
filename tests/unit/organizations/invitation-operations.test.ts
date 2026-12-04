import { describe, expect, it, vi } from "vitest";
import {
  createOrganizationInvitation,
  createOrganizationMembership,
  inviteOrganizationMember,
  resendOrganizationMemberInvitation,
} from "@/server/modules/organizations";

const at = new Date("2026-12-03T00:00:00Z");
const ownerMembership = createOrganizationMembership({
  id: "membership-1",
  organizationId: "org-1",
  userId: "owner-1",
  roles: ["owner"],
  joinedAt: at,
});
const invitation = createOrganizationInvitation({
  id: "invitation-1",
  organizationId: "org-1",
  email: "learner@example.com",
  roles: ["learner"],
  tokenDigest: "old-digest",
  createdByUserId: "owner-1",
  createdAt: at,
});

describe("organization invitation application operations", () => {
  it("authorizes, creates a token, and persists the invitation", async () => {
    const create = vi.fn(async (value) => value);
    const result = await inviteOrganizationMember(
      {
        id: "invitation-2",
        organizationId: "org-1",
        email: "learner@example.com",
        actorUserId: "owner-1",
        at,
      },
      {
        membershipReader: {
          findActiveInOrganization: async () => ownerMembership,
        },
        invitationWriter: { create },
        createToken: () => ({ token: "secret-token", digest: "new-digest" }),
      },
    );

    expect(result?.token).toBe("secret-token");
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        createdByUserId: "owner-1",
        tokenDigest: "new-digest",
      }),
    );
  });

  it("does not create or persist an invitation without permission", async () => {
    const createToken = vi.fn(() => ({ token: "secret", digest: "digest" }));
    const create = vi.fn();
    const result = await inviteOrganizationMember(
      {
        id: "invitation-2",
        organizationId: "org-1",
        email: "learner@example.com",
        actorUserId: "learner-1",
        at,
      },
      {
        membershipReader: {
          findActiveInOrganization: async () =>
            createOrganizationMembership({
              id: "membership-2",
              organizationId: "org-1",
              userId: "learner-1",
              roles: ["learner"],
              joinedAt: at,
            }),
        },
        invitationWriter: { create },
        createToken,
      },
    );

    expect(result).toBeNull();
    expect(createToken).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("allows a revoked invitation to resend using its observed status", async () => {
    const updateResent = vi.fn(async () => true);
    const result = await resendOrganizationMemberInvitation(
      {
        organizationId: "org-1",
        invitationId: "invitation-1",
        actorUserId: "owner-1",
        at,
      },
      {
        membershipReader: {
          findActiveInOrganization: async () => ownerMembership,
        },
        invitationReader: {
          findForOrganization: async () => ({
            ...invitation,
            status: "revoked",
          }),
        },
        invitationWriter: { updateResent },
        createToken: () => ({ token: "secret-token", digest: "new-digest" }),
      },
    );

    expect(result).toEqual({ token: "secret-token", message: null });
    expect(updateResent).toHaveBeenCalledWith({
      invitation: expect.objectContaining({ status: "pending" }),
      expectedStatus: "revoked",
    });
  });

  it("reports accepted invitations as unavailable without attempting resend", async () => {
    const updateResent = vi.fn();
    const result = await resendOrganizationMemberInvitation(
      {
        organizationId: "org-1",
        invitationId: "invitation-1",
        actorUserId: "owner-1",
        at,
      },
      {
        membershipReader: {
          findActiveInOrganization: async () => ownerMembership,
        },
        invitationReader: {
          findForOrganization: async () => ({
            ...invitation,
            status: "accepted",
          }),
        },
        invitationWriter: { updateResent },
        createToken: () => ({ token: "secret-token", digest: "new-digest" }),
      },
    );

    expect(result.message).toBe(
      "The invitation is no longer available to resend.",
    );
    expect(updateResent).not.toHaveBeenCalled();
  });
});
