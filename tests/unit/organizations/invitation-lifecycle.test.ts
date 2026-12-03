import { describe, expect, it } from "vitest";
import {
  acceptOrganizationInvitation,
  createOrganizationInvitation,
  InvitationEmailMismatchError,
  isInvitationPending,
  ORGANIZATION_INVITATION_TTL_MS,
  resendOrganizationInvitation,
  revokeOrganizationInvitation,
} from "@/server/modules/organizations/domain/invitation/organization-invitation";

const createdAt = new Date("2026-12-03T00:00:00Z");
const invitation = createOrganizationInvitation({
  id: "invite-1",
  organizationId: "org-1",
  email: "Learner@Example.com",
  roles: ["learner"],
  tokenDigest: "sha256:only-a-digest",
  createdByUserId: "admin-1",
  createdAt,
});

describe("organization invitation lifecycle", () => {
  it("expires after seven days and normalizes the invitee email", () => {
    expect(invitation.email).toBe("learner@example.com");
    expect(invitation.expiresAt.getTime() - createdAt.getTime()).toBe(
      ORGANIZATION_INVITATION_TTL_MS,
    );
    expect(
      isInvitationPending(
        invitation,
        new Date(invitation.expiresAt.getTime() - 1),
      ),
    ).toBe(true);
    expect(isInvitationPending(invitation, invitation.expiresAt)).toBe(false);
  });

  it("accepts only once for the matching verified email and token digest", () => {
    const accepted = acceptOrganizationInvitation({
      invitation,
      verifiedEmail: "learner@example.com",
      userId: "user-1",
      tokenDigest: "sha256:only-a-digest",
      at: new Date("2026-12-03T01:00:00Z"),
    });
    expect(accepted.status).toBe("accepted");
    expect(accepted.acceptedByUserId).toBe("user-1");
    expect(accepted.organizationId).toBe("org-1");
    expect(accepted.roles).toEqual(["learner"]);
    expect(() =>
      acceptOrganizationInvitation({
        invitation: accepted,
        verifiedEmail: "learner@example.com",
        userId: "user-1",
        tokenDigest: "sha256:only-a-digest",
        at: new Date("2026-12-03T02:00:00Z"),
      }),
    ).toThrow();
    expect(() =>
      acceptOrganizationInvitation({
        invitation,
        verifiedEmail: "other@example.com",
        userId: "user-1",
        tokenDigest: "sha256:only-a-digest",
        at: new Date("2026-12-03T01:00:00Z"),
      }),
    ).toThrow();
  });

  it("distinguishes a verified-email mismatch from an invalid invitation", () => {
    expect(() =>
      acceptOrganizationInvitation({
        invitation,
        verifiedEmail: "other@example.com",
        userId: "user-1",
        tokenDigest: "sha256:only-a-digest",
        at: new Date("2026-12-03T01:00:00Z"),
      }),
    ).toThrow(InvitationEmailMismatchError);
  });

  it("resends with a new digest and a fresh seven-day expiry", () => {
    const resent = resendOrganizationInvitation({
      invitation,
      newTokenDigest: "sha256:rotated",
      at: new Date("2026-12-04T00:00:00Z"),
    });
    expect(resent.tokenDigest).toBe("sha256:rotated");
    expect(resent.expiresAt.getTime() - resent.updatedAt.getTime()).toBe(
      ORGANIZATION_INVITATION_TTL_MS,
    );
    expect(() =>
      acceptOrganizationInvitation({
        invitation: resent,
        verifiedEmail: "learner@example.com",
        userId: "user-1",
        tokenDigest: invitation.tokenDigest,
        at: new Date("2026-12-04T01:00:00Z"),
      }),
    ).toThrow();
  });

  it("supports revocation", () => {
    expect(
      revokeOrganizationInvitation(invitation, new Date("2026-12-03T01:00:00Z"))
        .status,
    ).toBe("revoked");
  });
});
