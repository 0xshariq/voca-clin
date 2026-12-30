import { expect, it, vi } from "vitest";
import { deliverNoticeEmail } from "@/server/application/notifications/email";
import type { Notice } from "@/server/application/notifications/notification-store";

const mocks = vi.hoisted(() => ({ send: vi.fn(), getUser: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUser: mocks.getUser } }),
}));
vi.mock("@/server/infrastructure/integrations/email", () => ({
  sendEmail: mocks.send,
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: async () => ({}),
}));
vi.mock(
  "@/server/modules/identity-access/infrastructure/persistence/mongodb/auth-identity-mongo-repository",
  () => ({
    AuthIdentityMongoRepository: class {
      async findByUserId() {
        return { provider: "clerk", subjectId: "actor" };
      }
    },
  }),
);
vi.mock(
  "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository",
  () => ({
    UserMongoRepository: class {
      async findById() {
        return { id: "learner", status: "active" };
      }
    },
  }),
);

it("uses the verified invitation address without falling back to the primary address", async () => {
  const notice: Notice = {
    type: "institution-invitation",
    recipientUserId: "learner",
    sourceId: "invite",
    title: "Invitation",
    body: "Review",
    destination: "/institution",
    createdAt: new Date(),
    deadline: new Date(Date.now() + 60000),
  };
  const bound = {
    emailAddress: "invited@example.org",
    verification: { status: "verified" },
  };
  const primaryEmailAddress = {
    emailAddress: "personal@example.org",
    verification: { status: "verified" },
  };
  mocks.getUser.mockResolvedValue({
    primaryEmailAddress,
    emailAddresses: [bound, primaryEmailAddress],
  });
  mocks.send.mockResolvedValue("accepted");
  vi.stubEnv("EMAIL_PROVIDER", "zoho-cpaas");
  vi.stubEnv("EMAIL_DELIVERY_ENABLED", "true");
  vi.stubEnv("EMAIL_CONFIRMED_SENDER", "test@example.org");
  try {
    await deliverNoticeEmail(notice, bound.emailAddress);
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ recipient: bound.emailAddress }),
    );
    bound.verification.status = "unverified";
    await deliverNoticeEmail(notice, bound.emailAddress);
    await deliverNoticeEmail(notice);
    await deliverNoticeEmail(
      { ...notice, deadline: new Date(0) },
      primaryEmailAddress.emailAddress,
    );
    expect(mocks.send).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllEnvs();
  }
});
