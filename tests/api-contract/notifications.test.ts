import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/notifications/route";

const mocks = vi.hoisted(() => ({ current: vi.fn(), list: vi.fn() }));
vi.mock("@/server/application/experience", () => ({
  currentExperience: mocks.current,
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: async () => ({}),
}));
vi.mock("@/server/application/notifications/notification-store", () => ({
  NotificationStore: class {
    list = mocks.list;
  },
}));

it("denies anonymous access before querying notifications", async () => {
  mocks.current.mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
  expect(mocks.list).not.toHaveBeenCalled();
});

it("returns only private, recipient-scoped summaries", async () => {
  mocks.current.mockResolvedValue({
    userId: "learner",
    choices: [],
    authorizedStaff: false,
    destination: "/learn",
  });
  mocks.list.mockResolvedValue({
    unread: 1,
    items: [
      {
        _id: { toHexString: () => "id" },
        title: "Due",
        body: "Reminder",
        deadline: null,
        readAt: null,
        destination: "/learn",
        sourceId: "private",
      },
    ],
  });
  const response = await GET();
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(mocks.list).toHaveBeenCalledWith("learner", expect.any(Date), false);
  expect((await response.json()).items[0]).not.toHaveProperty("sourceId");
});
