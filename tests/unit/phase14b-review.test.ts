import { expect, it, vi } from "vitest";
import { searchPublicDiscovery } from "@/server/application/composition/discovery";
import { notifyAssignment } from "@/server/application/notifications/events";
import { createOrganizationAssignment } from "@/server/modules/organizations";

const mocks = vi.hoisted(() => ({
  candidates: [] as {
    kind: string;
    approvalId: string;
    resourceId: string;
    version: string;
    title: string;
  }[],
  insert: vi.fn(),
  warn: vi.fn(),
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: async () => ({}),
}));
vi.mock("@/server/infrastructure/observability", () => ({
  logger: { warn: mocks.warn },
}));
vi.mock(
  "@/server/infrastructure/integrations/search/full-text-search-provider",
  () => ({
    MongoSearchProvider: class {
      search(_: string, offset: number) {
        return mocks.candidates.slice(offset, offset + 50);
      }
    },
  }),
);
vi.mock("@/server/modules/platform-operations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ApprovalMongoRepository: class {
    latestDiscovery(_: string, id: string) {
      return { id, payload: { discoverable: Number(id) >= 21 } };
    }
  },
}));
vi.mock("@/server/application/composition/learning-delivery", () => ({
  getLearningDeliveryRuntime: async () => ({
    getDeliverableCurriculum: async ({
      curriculumId,
    }: {
      curriculumId: string;
    }) => ({ version: 1, name: curriculumId }),
  }),
}));
vi.mock("@/server/application/composition/organizations", () => ({
  getOrganizationsRuntime: async () => ({
    participation: {
      memberships: {
        listForOrganization: async () => [
          { userId: "learner", roles: ["learner"] },
        ],
      },
    },
  }),
}));
vi.mock("@/server/application/notifications/notification-store", () => ({
  NotificationStore: class {
    insert = mocks.insert;
  },
}));
vi.mock("@/server/application/notifications/run-reminders", () => ({
  evaluateAssignmentReminders: vi.fn(),
}));

it("counts only eligible matches across index batches and checks the next eligible result", async () => {
  mocks.candidates = Array.from({ length: 52 }, (_, i) => ({
    kind: "curriculum",
    approvalId: String(i),
    resourceId: String(i),
    version: "1",
    title: String(i),
  }));
  const first = await searchPublicDiscovery("course", 1);
  expect(first.items[0].title).toBe("21");
  expect(first.next).toBe(true);
  const second = await searchPublicDiscovery("course", 2);
  expect(second.items[0].title).toBe("41");
  expect(second.next).toBe(false);
  mocks.candidates.length = 21;
  expect(await searchPublicDiscovery("course", 1)).toEqual({
    items: [],
    next: false,
  });
});

it("isolates publication notification failures and retries the same event", async () => {
  const assignment = createOrganizationAssignment({
    id: "assignment",
    organizationId: "org",
    createdByUserId: "staff",
    learnerUserIds: ["learner"],
    resource: {
      module: "curriculum",
      owner: "platform",
      ownerId: null,
      resourceId: "course",
      versionId: "1",
    },
    at: new Date(),
  });
  mocks.insert.mockRejectedValueOnce(new Error("Unavailable"));
  await notifyAssignment(assignment, "assignment-published");
  expect(mocks.warn).toHaveBeenCalled();
  await notifyAssignment(assignment, "assignment-published");
  expect(mocks.insert).toHaveBeenCalledTimes(2);
  expect(mocks.insert.mock.calls[1][0].sourceId).toBe("assignment");
});
