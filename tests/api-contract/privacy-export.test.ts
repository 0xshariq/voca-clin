import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/privacy/export/route";

const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  status: vi.fn(),
  claim: vi.fn(),
  audit: vi.fn(),
  read: vi.fn(),
}));
vi.mock("@/server/application/composition/privacy", () => ({
  freshPrivacyActor: mocks.actor,
  privacyRequests: async () => ({ updateOne: mocks.claim }),
}));
vi.mock(
  "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository",
  () => ({
    UserMongoRepository: class {
      findById = mocks.status;
    },
  }),
);
vi.mock("@/server/application/composition/platform-operations", () => ({
  getPlatformOperationsRuntime: async () => ({
    database: {
      collection: () => ({
        findOne: mocks.read,
        find: () => ({ limit: () => ({ toArray: async () => [] }) }),
      }),
    },
    withAuditTransaction: (
      fn: (session: object, audit: typeof mocks.audit) => unknown,
    ) => fn({}, mocks.audit),
  }),
}));
const id = "12345678-1234-1234-1234-123456789abc";
const request = (origin = "https://example.org", value = id) =>
  new Request("https://example.org/api/privacy/export", {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({ id: value }),
  });
it("blocks cross-origin, anonymous and malformed requests before querying private data", async () => {
  expect((await POST(request("https://other.example"))).status).toBe(403);
  mocks.actor.mockResolvedValueOnce(null);
  expect((await POST(request())).status).toBe(403);
  mocks.actor.mockResolvedValue({ userId: "learner" });
  expect((await POST(request(undefined, "bad"))).status).toBe(403);
  expect(mocks.claim).not.toHaveBeenCalled();
});
it("binds the download to a current account, single-use request and permitted fields", async () => {
  mocks.actor.mockResolvedValue({ userId: "learner" });
  mocks.status
    .mockResolvedValueOnce({ status: "suspended" })
    .mockResolvedValue({ status: "active", createdAt: new Date() });
  expect((await POST(request())).status).toBe(403);
  mocks.claim
    .mockResolvedValueOnce({ matchedCount: 1 })
    .mockResolvedValue({ matchedCount: 0 });
  mocks.read.mockResolvedValue({ displayName: "Learner" });
  const result = await POST(request());
  expect(result.status).toBe(200);
  expect(await result.json()).toMatchObject({
    profile: { displayName: "Learner" },
    goals: [],
    examinations: [],
    consent: [],
  });
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.claim).toHaveBeenCalledWith(
    {
      _id: id,
      userId: "learner",
      kind: { $in: ["Export", "Access"] },
      status: "ready",
      readyUntil: { $gt: expect.any(Date) },
    },
    expect.anything(),
    expect.anything(),
  );
  expect(mocks.read).toHaveBeenCalledWith(
    { userId: "learner" },
    expect.objectContaining({
      projection: {
        _id: 0,
        displayName: 1,
        "preferences.interfaceLanguage": 1,
        "personalization.profession": 1,
        "personalization.specialty": 1,
        "personalization.stage": 1,
        "personalization.startingLevel": 1,
        "personalization.destination": 1,
        "personalization.timeZone": 1,
        createdAt: 1,
        updatedAt: 1,
      },
    }),
  );
  expect((await POST(request())).status).toBe(403);
  expect(mocks.audit).toHaveBeenCalledOnce();
});
