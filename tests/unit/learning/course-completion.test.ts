import { describe, expect, it, vi } from "vitest";
import {
  countCompletedRequiredActivities,
  evaluateLearningEnrolmentCompletion,
} from "@/server/modules/learning/application/enrolment/evaluate-learning-enrolment-completion";
import { getLearnerLearningSummary } from "@/server/modules/learning/application/summary/get-learner-learning-summary";
import {
  completeLearningEnrolment,
  createLearningEnrolment,
  type LearningEnrolment,
  LearningEnrolmentInvariantError,
} from "@/server/modules/learning/domain/enrolment/learning-enrolment";
import { requiredActivityReferences } from "@/server/modules/learning/domain/enrolment/required-activity-references";
import type { LearningActivityVersion } from "@/server/modules/learning/ports/learning-activity-repository";

const enrolledAt = new Date("2026-12-20T10:00:00.000Z");
const completedAt = new Date("2026-12-26T09:00:00.000Z");

function createEnrolment(
  overrides: Partial<LearningEnrolment> = {},
): LearningEnrolment {
  return {
    ...createLearningEnrolment({
      id: "enrolment-1",
      learnerUserId: "learner-1",
      curriculumId: "curriculum-1",
      curriculumVersion: 2,
      context: { kind: "personal" },
      at: enrolledAt,
    }),
    ...overrides,
  };
}

const requiredActivities = [
  { activityId: "activity-1", activityVersion: 1, publishedVersionId: "pub-1" },
  { activityId: "activity-2", activityVersion: 1, publishedVersionId: "pub-2" },
] as const;

function completedAttempt(
  overrides: Partial<{
    attemptId: string;
    activityId: string;
    activityVersion: number;
    publishedVersionId: string;
    organizationAssignmentId: string | null;
    learnerUserId: string;
    activityType: "reading" | "single_choice";
    learningEnrolmentId: string | null;
    completedAt: Date;
  }> = {},
) {
  return {
    attemptId: "attempt-1",
    learnerUserId: "learner-1",
    activityId: "activity-1",
    activityVersion: 1,
    publishedVersionId: "pub-1",
    activityType: "single_choice" as const,
    learningEnrolmentId: "enrolment-1",
    organizationAssignmentId: null,
    completedAt,
    ...overrides,
  };
}

function createEvaluationDependencies(
  options: Readonly<{
    enrolment?: LearningEnrolment | null;
    curriculum?: {
      id: string;
      version: number;
      requiredActivities: readonly {
        activityId: string;
        activityVersion: number;
        publishedVersionId: string;
      }[];
    } | null;
    completed?: ReturnType<typeof completedAttempt>[];
    updateResults?: boolean[];
    rereadEnrolment?: LearningEnrolment | null;
  }> = {},
) {
  const updateLifecycle = vi.fn(
    async () => options.updateResults?.shift() ?? true,
  );
  const initialEnrolment =
    options.enrolment === undefined ? createEnrolment() : options.enrolment;
  const findByIdForLearner =
    options.rereadEnrolment !== undefined
      ? vi
          .fn()
          .mockResolvedValueOnce(initialEnrolment)
          .mockResolvedValue(options.rereadEnrolment)
      : vi.fn(async () => initialEnrolment);
  return {
    enrolments: { findByIdForLearner, updateLifecycle },
    curricula: {
      getPublishedForCompletion: vi.fn(async () =>
        options.curriculum === undefined
          ? {
              id: "curriculum-1",
              version: 2,
              requiredActivities,
            }
          : options.curriculum,
      ),
    },
    attempts: {
      listCompletedForEnrolment: vi.fn(
        async () =>
          options.completed ?? [
            completedAttempt(),
            completedAttempt({
              activityId: "activity-2",
              publishedVersionId: "pub-2",
            }),
          ],
      ),
    },
    now: () => completedAt,
    updateLifecycle,
  };
}

describe("learning enrolment completion domain", () => {
  it("completes an active personal enrolment once and records completion time", () => {
    const completed = completeLearningEnrolment(createEnrolment(), {
      at: completedAt,
    });
    expect(completed).toMatchObject({
      status: "completed",
      completedAt,
      updatedAt: completedAt,
      revision: 1,
      withdrawnAt: null,
    });
    expect(() =>
      completeLearningEnrolment(completed, { at: completedAt }),
    ).toThrow(LearningEnrolmentInvariantError);
  });

  it("rejects institutional, withdrawn and out-of-order completion", () => {
    const institutional = createEnrolment({
      context: {
        kind: "institutional",
        organizationId: "org-1",
        assignmentId: null,
      },
    });
    expect(() =>
      completeLearningEnrolment(institutional, { at: completedAt }),
    ).toThrow(LearningEnrolmentInvariantError);
    const withdrawn = createEnrolment({ status: "withdrawn" });
    expect(() =>
      completeLearningEnrolment(withdrawn, { at: completedAt }),
    ).toThrow(LearningEnrolmentInvariantError);
    expect(() =>
      completeLearningEnrolment(createEnrolment(), {
        at: new Date(enrolledAt.getTime() - 1),
      }),
    ).toThrow(LearningEnrolmentInvariantError);
  });
});

describe("required activity references", () => {
  it("collects de-duplicated learning-module references independent of node order", () => {
    const contentA = {
      module: "learning",
      contentId: "activity-1",
      versionId: "pub-1",
    };
    const contentB = {
      module: "learning",
      contentId: "activity-2",
      versionId: "pub-2",
    };
    const first = requiredActivityReferences({
      nodes: [
        { content: [contentA] },
        { content: [] },
        { content: [contentA, contentB] },
      ],
    });
    const second = requiredActivityReferences({
      nodes: [{ content: [contentB, contentA, contentA] }],
    });
    expect(first).toHaveLength(2);
    expect(new Set(first.map((item) => item.contentId))).toEqual(
      new Set(second.map((item) => item.contentId)),
    );
  });

  it("ignores content outside the learning module", () => {
    const references = requiredActivityReferences({
      nodes: [
        {
          content: [
            { module: "examination", contentId: "exam-1", versionId: "v1" },
            { module: "learning", contentId: "activity-1", versionId: "pub-1" },
          ],
        },
      ],
    });
    expect(references).toEqual([
      { module: "learning", contentId: "activity-1", versionId: "pub-1" },
    ]);
  });
});

describe("enrollment completion evaluation", () => {
  it("completes only when every required exact activity version is completed", async () => {
    const dependencies = createEvaluationDependencies();
    const result = await evaluateLearningEnrolmentCompletion(
      { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
      dependencies,
    );
    expect(result).toEqual({
      status: "completed",
      reason: "completed",
      enrolmentId: "enrolment-1",
      requiredCount: 2,
      completedCount: 2,
    });
    expect(dependencies.updateLifecycle).toHaveBeenCalledWith({
      enrolment: expect.objectContaining({
        status: "completed",
        revision: 1,
        completedAt,
      }),
      expectedRevision: 0,
    });
  });

  it("does not complete when a required activity is incomplete or only another version was completed", async () => {
    const dependencies = createEvaluationDependencies({
      completed: [
        completedAttempt(),
        completedAttempt({
          activityId: "activity-2",
          publishedVersionId: "pub-2-old",
        }),
      ],
    });
    const result = await evaluateLearningEnrolmentCompletion(
      { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
      dependencies,
    );
    expect(result).toMatchObject({
      status: "not-completed",
      reason: "not-completed",
      requiredCount: 2,
      completedCount: 1,
    });
    expect(dependencies.updateLifecycle).not.toHaveBeenCalled();
  });

  it("reports ineligible, withdrawn, already-completed, unavailable and missing-activity outcomes", async () => {
    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "missing" },
        createEvaluationDependencies({ enrolment: null }),
      ),
    ).resolves.toMatchObject({ status: "not-completed", reason: "ineligible" });

    // Phase 13: an institutional assignment enrolment completes under the same
    // rule, counting only attempts recorded against that assignment context.
    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({
          enrolment: createEnrolment({
            context: {
              kind: "institutional",
              organizationId: "org-1",
              assignmentId: "assignment-1",
            },
          }),
        }),
      ),
    ).resolves.toMatchObject({
      status: "not-completed",
      reason: "not-completed",
      requiredCount: 2,
      completedCount: 0,
    });

    // A legacy institutional context without an assignment remains ineligible.
    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({
          enrolment: createEnrolment({
            context: {
              kind: "institutional",
              organizationId: "org-1",
              assignmentId: null,
            },
          }),
        }),
      ),
    ).resolves.toMatchObject({ reason: "ineligible" });

    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({
          enrolment: createEnrolment({ status: "withdrawn" }),
        }),
      ),
    ).resolves.toMatchObject({ reason: "withdrawn" });

    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({
          enrolment: createEnrolment({ status: "completed" }),
        }),
      ),
    ).resolves.toMatchObject({
      status: "already-completed",
      reason: "already-completed",
    });

    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({ curriculum: null }),
      ),
    ).resolves.toMatchObject({ reason: "version-unavailable" });

    await expect(
      evaluateLearningEnrolmentCompletion(
        { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
        createEvaluationDependencies({
          curriculum: {
            id: "curriculum-1",
            version: 2,
            requiredActivities: [],
          },
        }),
      ),
    ).resolves.toMatchObject({ reason: "missing-activities" });
  });

  it("re-reads a conflict once and treats a concurrent completion as idempotent", async () => {
    const completedEnrolment = completeLearningEnrolment(createEnrolment(), {
      at: completedAt,
    });
    const dependencies = createEvaluationDependencies({
      updateResults: [false],
      rereadEnrolment: completedEnrolment,
    });
    const result = await evaluateLearningEnrolmentCompletion(
      { learnerUserId: "learner-1", learningEnrolmentId: "enrolment-1" },
      dependencies,
    );
    expect(result).toMatchObject({
      status: "already-completed",
      reason: "already-completed",
    });
    expect(dependencies.updateLifecycle).toHaveBeenCalledOnce();
  });

  it("ignores attempts recorded for an institutional assignment", () => {
    expect(
      countCompletedRequiredActivities(requiredActivities, [
        completedAttempt({ organizationAssignmentId: "assignment-1" }),
        completedAttempt({
          activityId: "activity-2",
          publishedVersionId: "pub-2",
        }),
      ]),
    ).toBe(1);
  });
});

describe("learner learning summary", () => {
  const now = new Date("2026-12-26T15:30:00.000Z");

  function createSummaryDependencies(
    options: { title?: string; version?: number } = {},
  ) {
    const summarizeCompletedForLearner = vi.fn(async () => ({
      totalCompleted: 4,
      readingCompleted: 3,
      dailyCounts: [{ date: "2026-12-26", count: 2 }],
      recent: [
        completedAttempt({
          completedAt: new Date("2026-12-26T11:00:00.000Z"),
        }),
      ],
    }));
    const findByPublishedVersion = vi.fn(
      async () =>
        ({
          publishedVersionId: "pub-1",
          activity: {
            evaluation: null,
            content: {
              schemaVersion: 1,
              id: "activity-1",
              version: options.version ?? 1,
              type: "single_choice" as const,
              title: options.title ?? "Reading a care note",
              skills: ["reading"] as const,
              payload: {
                prompt: "Choose one.",
                options: [
                  { id: "a", text: "First" },
                  { id: "b", text: "Second" },
                ],
              },
            },
          },
        }) as unknown as LearningActivityVersion,
    );
    return {
      attempts: { summarizeCompletedForLearner },
      activities: { findByPublishedVersion },
      summarizeCompletedForLearner,
      findByPublishedVersion,
    };
  }

  it("builds seven UTC days, counts and exact-version recent titles", async () => {
    const dependencies = createSummaryDependencies();
    const summary = await getLearnerLearningSummary(
      { learnerUserId: "learner-1", now, days: 7 },
      dependencies,
    );
    expect(summary.totalCompletedActivities).toBe(4);
    expect(summary.readingParticipationCount).toBe(3);
    expect(summary.days).toHaveLength(7);
    expect(summary.days[0]).toEqual({ date: "2026-12-20", count: 0 });
    expect(summary.days[6]).toEqual({ date: "2026-12-26", count: 2 });
    expect(summary.recent[0]).toMatchObject({
      activityId: "activity-1",
      title: "Reading a care note",
    });
    expect(dependencies.summarizeCompletedForLearner).toHaveBeenCalledWith({
      learnerUserId: "learner-1",
      since: new Date("2026-12-20T00:00:00.000Z"),
      recentLimit: 4,
    });
  });

  it("uses a neutral fallback title when the exact activity version cannot be resolved", async () => {
    const dependencies = createSummaryDependencies({ version: 9 });
    const summary = await getLearnerLearningSummary(
      { learnerUserId: "learner-1", now },
      dependencies,
    );
    expect(summary.recent[0]?.title).toBe("Untitled activity");
  });
});
