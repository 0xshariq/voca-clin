import { expect, it, vi } from "vitest";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";

const reads = vi.hoisted(() => ({
  curriculum: vi.fn(),
  publication: vi.fn(),
  activity: vi.fn(),
  attempt: vi.fn(),
  enrolment: vi.fn(),
}));
vi.mock("@/server/application/composition/curriculum", () => ({
  getCurriculumRuntime: () => ({}),
}));
vi.mock("@/server/application/composition/governance", () => ({
  getGovernanceRuntime: () => ({
    rights: {
      listForContentVersion: async (_id: string, version: unknown) => [
        { status: "recorded", version },
      ],
    },
  }),
}));
vi.mock("@/server/infrastructure/persistence/mongodb", () => ({
  getDatabase: () => ({}),
}));
vi.mock(
  "@/server/modules/commercial/domain/entitlement-grant/entitlement-grant",
  () => ({
    resolveEntitlement: () => ({
      grants: [{ source: { kind: "personal", userId: "learner" } }],
    }),
  }),
);
vi.mock(
  "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository",
  () => ({
    EntitlementGrantMongoRepository: class {
      async findCurrentForUser() {
        return [];
      }
    },
  }),
);
vi.mock("@/server/modules/curriculum", () => ({
  getPublishedCurriculumVersion: reads.curriculum,
}));
vi.mock("@/server/modules/governance", async (original) => ({
  ...(await original<object>()),
  isContentVersionPublished: reads.publication,
}));
vi.mock("@/server/modules/learning", () => ({
  ActivityAttemptMongoRepository: class {
    hasCompletedActivity = reads.attempt;
  },
  LearningActivityMongoRepository: class {
    findByPublishedVersion = reads.activity;
  },
  LearningEnrolmentMongoRepository: class {
    findByIdForLearner = reads.enrolment;
  },
}));

it("shares exact publication reads while preserving node and enrolment identities", async () => {
  const runtime = await getLearningDeliveryRuntime();
  const reference = {
    module: "learning",
    contentId: "activity",
    versionId: "published",
  };
  reads.enrolment.mockImplementation(async ({ enrolmentId }) => ({
    id: enrolmentId,
    status: enrolmentId === "closed" ? "withdrawn" : "active",
    context: { kind: "personal" },
    curriculumId: "course",
    curriculumVersion: 1,
  }));
  reads.curriculum.mockResolvedValue({
    id: "course",
    version: 1,
    status: "published",
    nodes: ["first", "second"].map((id, sortOrder) => ({
      id,
      sortOrder,
      content: [reference, reference],
      prerequisiteNodeIds: sortOrder ? ["first"] : [],
    })),
  });
  reads.publication.mockResolvedValue(true);
  reads.activity.mockResolvedValue({
    publishedVersionId: "published",
    activity: {
      content: {
        id: "activity",
        version: 1,
        type: "reading",
        title: "   ",
      },
    },
  });
  reads.attempt.mockImplementation(
    async ({ learningEnrolmentId }) => learningEnrolmentId === "a",
  );
  const input = {
    learnerUserId: "learner",
    enrolmentIds: ["a", "b", "a", "closed"],
  };
  const { candidates: items, hasUnavailableLearning } =
    await runtime.listPathCandidates(input);
  expect(hasUnavailableLearning).toBe(true);
  expect(items[0].title).toBe("Untitled activity");
  expect(new Set(items.map((item) => item.id)).size).toBe(4);
  expect(items.map((item) => item.completed)).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect(items[1].prerequisites).toEqual([items[0].id]);
  expect(items[3].prerequisites).toEqual([items[2].id]);
  expect(reads.enrolment).toHaveBeenCalledWith({
    learnerUserId: "learner",
    enrolmentId: "a",
  });
  expect(reads.curriculum).toHaveBeenCalledTimes(1);
  expect(reads.activity).toHaveBeenCalledTimes(1);
  expect(reads.publication).toHaveBeenCalledTimes(2);
  expect(reads.attempt).toHaveBeenCalledTimes(2);
  reads.activity.mockResolvedValue({
    publishedVersionId: "published",
    activity: {
      content: {
        id: "activity",
        version: 1,
        type: "reading",
        title: "  Reading  ",
      },
    },
  });
  const verified = await runtime.listPathCandidates({
    ...input,
    enrolmentIds: ["a"],
  });
  expect(verified.hasUnavailableLearning).toBe(false);
  expect(verified.candidates[0].title).toBe("Reading");
  reads.publication.mockResolvedValue(false);
  expect(await runtime.listPathCandidates(input)).toEqual({
    candidates: [],
    hasUnavailableLearning: true,
  });
  expect(
    await runtime.listPathCandidates({ ...input, learnerUserId: "other" }),
  ).toEqual({ candidates: [], hasUnavailableLearning: true });
  expect(reads.enrolment).toHaveBeenCalledTimes(7);
});
