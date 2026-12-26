import { describe, expect, it, vi } from "vitest";
import { ApplicationError } from "@/server/application/errors/application-error";
import { createEntitlementGrant } from "@/server/modules/commercial/domain/entitlement-grant/create-entitlement-grant";
import { enrolInLearningResource } from "@/server/modules/learning/application/enrolment/enrol-in-learning-resource";
import {
  createLearningEnrolment,
  LearningEnrolmentConflictError,
} from "@/server/modules/learning/domain/enrolment/learning-enrolment";

const at = new Date("2026-12-17T10:00:00.000Z");
const input = {
  learnerUserId: "learner-1",
  curriculumId: "curriculum-1",
  curriculumVersion: 1,
  context: { kind: "personal" as const },
};

function createDependencies(
  overrides: {
    published?: boolean;
    grants?: ReturnType<typeof createEntitlementGrant>[];
    completed?: boolean;
    includeGoalReader?: boolean;
    enrollmentConflict?: boolean;
  } = {},
) {
  const activeGrant = createEntitlementGrant({
    id: "grant-1",
    subjectUserId: input.learnerUserId,
    source: { kind: "personal", userId: input.learnerUserId },
    capabilities: ["learn"],
    startsAt: new Date("2026-12-01T00:00:00.000Z"),
  });
  const enrolment = createLearningEnrolment({
    id: "enrolment-1",
    learnerUserId: input.learnerUserId,
    curriculumId: input.curriculumId,
    curriculumVersion: input.curriculumVersion,
    context: input.context,
    at,
  });
  const createOrGetActive = vi.fn(async () => ({
    enrolment,
    created: true,
  }));
  return {
    dependencies: {
      curricula: {
        isPublishedVersion: vi.fn(async () => overrides.published ?? true),
      },
      entitlements: {
        findCurrentForUser: vi.fn(
          async () => overrides.grants ?? [activeGrant],
        ),
      },
      ...(overrides.includeGoalReader === false
        ? {}
        : {
            learningGoals: {
              isOwnedByLearner: vi.fn(async () => true),
            },
          }),
      enrolments: {
        listActiveForLearner: vi.fn(async () => []),
        listCompletedForLearner: vi.fn(async () => []),
        findCompletedByIdentity: vi.fn(async () =>
          overrides.completed ? enrolment : null,
        ),
        createOrGetActive: overrides.enrollmentConflict
          ? vi.fn(async () => {
              throw new LearningEnrolmentConflictError();
            })
          : createOrGetActive,
        findActiveByIdentity: vi.fn(async () => null),
        findByIdForLearner: vi.fn(async () => null),
        updateLifecycle: vi.fn(async () => false),
      },
      now: () => at,
    },
    createOrGetActive,
  };
}

describe("enrol in learning resource", () => {
  it("creates an enrollment only after current personal access and publication checks", async () => {
    const { dependencies, createOrGetActive } = createDependencies();
    const result = await enrolInLearningResource(input, dependencies);
    expect(result.created).toBe(true);
    expect(createOrGetActive).toHaveBeenCalledOnce();
    expect(dependencies.curricula.isPublishedVersion).toHaveBeenCalledWith({
      curriculumId: "curriculum-1",
      version: 1,
    });
  });

  it("rejects organization grants for personal enrollment", async () => {
    const organizationGrant = createEntitlementGrant({
      id: "grant-organization",
      subjectUserId: input.learnerUserId,
      source: { kind: "organization", organizationId: "org-1" },
      capabilities: ["learn"],
      startsAt: new Date("2026-12-01T00:00:00.000Z"),
    });
    const { dependencies, createOrGetActive } = createDependencies({
      grants: [organizationGrant],
    });
    await expect(
      enrolInLearningResource(input, dependencies),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(createOrGetActive).not.toHaveBeenCalled();
  });

  it("revalidates access before returning an existing active enrollment", async () => {
    const { dependencies, createOrGetActive } = createDependencies({
      grants: [],
    });
    await expect(
      enrolInLearningResource(input, dependencies),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(createOrGetActive).not.toHaveBeenCalled();
  });

  it("allows goal-free enrollment without a goal reader and fails closed for an unverified goal", async () => {
    const state = createDependencies({ includeGoalReader: false });
    await expect(
      enrolInLearningResource(input, state.dependencies),
    ).resolves.toMatchObject({ created: true });

    await expect(
      enrolInLearningResource(
        { ...input, learningGoalId: "goal-1" },
        state.dependencies,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(state.createOrGetActive).toHaveBeenCalledOnce();
  });

  it("fails closed for institutional enrollment and completed retakes", async () => {
    const { dependencies, createOrGetActive } = createDependencies();
    await expect(
      enrolInLearningResource(
        {
          ...input,
          context: {
            kind: "institutional",
            organizationId: "org-1",
            assignmentId: null,
          },
        },
        dependencies,
      ),
    ).rejects.toBeInstanceOf(ApplicationError);
    expect(createOrGetActive).not.toHaveBeenCalled();

    const completed = createDependencies({ completed: true });
    await expect(
      enrolInLearningResource(input, completed.dependencies),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(completed.createOrGetActive).not.toHaveBeenCalled();
  });

  it("maps an active-enrollment race to a retryable conflict", async () => {
    const { dependencies } = createDependencies({ enrollmentConflict: true });
    await expect(
      enrolInLearningResource(input, dependencies),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
