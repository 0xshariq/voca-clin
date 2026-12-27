import { describe, expect, it, vi } from "vitest";
import { completeActivityAttempt as completeAttempt } from "@/server/modules/learning/application/activity/complete-activity-attempt";
import { resumeActivityAttempt } from "@/server/modules/learning/application/activity/resume-activity-attempt";
import { saveActivityResponse } from "@/server/modules/learning/application/activity/save-activity-response";
import { startActivityAttempt } from "@/server/modules/learning/application/activity/start-activity-attempt";
import {
  completeActivityAttempt,
  createActivityAttempt,
  saveActivityResponse as saveDomainResponse,
} from "@/server/modules/learning/domain/activity/activity-attempt";
import { createLearningActivity } from "@/server/modules/learning/domain/activity/learning-activity";

const at = new Date("2026-12-17T10:00:00.000Z");
const content = {
  schemaVersion: 1,
  id: "activity-1",
  version: 1,
  type: "single_choice",
  title: "Choose an answer",
  skills: ["reading"],
  payload: {
    prompt: "Choose one.",
    options: [
      { id: "a", text: "First" },
      { id: "b", text: "Second" },
    ],
  },
} as const;
const evaluation = {
  schemaVersion: 1,
  activityId: "activity-1",
  activityVersion: 1,
  type: "single_choice",
  answerKey: { correctOptionId: "a", explanation: "Correct." },
} as const;
const learningActivity = createLearningActivity({ content, evaluation });
const publishedVersionId = "activity-version-opaque-1";
const learningActivityVersion = {
  activity: learningActivity,
  publishedVersionId,
};
const response = {
  schemaVersion: 1,
  type: "single_choice",
  selectedOptionId: "a",
} as const;

function createAttempt() {
  return createActivityAttempt({
    id: "0123456789abcdef01234567",
    learnerUserId: "learner-1",
    activity: { id: content.id, version: content.version, type: content.type },
    publishedVersionId,
    learningEnrolmentId: "enrolment-1",
    idempotencyKey: "start-1",
    at,
  });
}

function createDependencies(
  options: {
    attempt?: ReturnType<typeof createAttempt>;
    latestAttempt?: ReturnType<typeof createAttempt>;
    activity?: typeof learningActivityVersion | null;
    updateSucceeds?: boolean;
    createSucceeds?: boolean;
  } = {},
) {
  const attempt = options.attempt ?? createAttempt();
  const activities = {
    getForLearner: vi.fn(async () =>
      options.activity === undefined
        ? learningActivityVersion
        : options.activity,
    ),
  };
  const attempts = {
    listByLearnerPage: vi.fn(async () => ({
      attempts: [],
      nextCursor: null,
      hasMore: false,
    })),
    findByIdForLearner: vi
      .fn(async () => attempt)
      .mockResolvedValueOnce(attempt)
      .mockResolvedValueOnce(options.latestAttempt ?? attempt),
    findLatestForActivity: vi.fn(async () => attempt),
    hasCompletedActivity: vi.fn(async () => false),
    findByIdempotencyKey: vi.fn(async () => attempt),
    listCompletedForEnrolment: vi.fn(async () => []),
    summarizeCompletedForLearner: vi.fn(async () => ({
      totalCompleted: 0,
      readingCompleted: 0,
      dailyCounts: [],
      recent: [],
    })),
    hasAttemptStartedBefore: vi.fn(async () => false),
    createOrGet: vi.fn(async () => ({
      attempt,
      created: options.createSucceeds ?? true,
    })),
    updateIfRevision: vi.fn(async () => options.updateSucceeds ?? true),
  };
  return { activities, attempts, now: () => at };
}

describe("activity attempt application operations", () => {
  it("starts idempotently only after authorized exact-version activity lookup", async () => {
    const dependencies = createDependencies({ createSucceeds: false });
    const result = await startActivityAttempt(
      {
        learnerUserId: "learner-1",
        activityId: content.id,
        publishedVersionId,
        learningEnrolmentId: "enrolment-1",
        idempotencyKey: "start-1",
      },
      dependencies,
    );

    expect(result.created).toBe(false);
    expect(result.attempt).not.toHaveProperty("learnerUserId");
    expect(result.attempt).not.toHaveProperty("idempotencyKey");
    expect(dependencies.activities.getForLearner).toHaveBeenCalledWith({
      learnerUserId: "learner-1",
      activityId: content.id,
      publishedVersionId,
      learningEnrolmentId: "enrolment-1",
      organizationAssignmentId: null,
    });
  });

  it("rejects a published reference whose server mapping resolves to another version ID", async () => {
    const dependencies = createDependencies({
      activity: {
        ...learningActivityVersion,
        publishedVersionId: "different-opaque-version",
      },
    });

    await expect(
      startActivityAttempt(
        {
          learnerUserId: "learner-1",
          activityId: content.id,
          publishedVersionId,
          learningEnrolmentId: "enrolment-1",
          idempotencyKey: "start-mismatch",
        },
        dependencies,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dependencies.attempts.createOrGet).not.toHaveBeenCalled();
  });

  it("saves only after reauthorizing and persists with compare-and-set", async () => {
    const dependencies = createDependencies();
    const saved = await saveActivityResponse(
      {
        learnerUserId: "learner-1",
        attemptId: "0123456789abcdef01234567",
        expectedRevision: 0,
        response,
      },
      dependencies,
    );
    expect(saved.revision).toBe(1);
    expect(saved).not.toHaveProperty("learnerUserId");
    expect(dependencies.attempts.updateIfRevision).toHaveBeenCalledOnce();

    const denied = createDependencies({ activity: null });
    await expect(
      saveActivityResponse(
        {
          learnerUserId: "learner-1",
          attemptId: "0123456789abcdef01234567",
          expectedRevision: 0,
          response,
        },
        denied,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(denied.attempts.updateIfRevision).not.toHaveBeenCalled();
  });

  it("rejects response identifiers outside the exact activity without persisting", async () => {
    const dependencies = createDependencies();
    await expect(
      saveActivityResponse(
        {
          learnerUserId: "learner-1",
          attemptId: "0123456789abcdef01234567",
          expectedRevision: 0,
          response: {
            schemaVersion: 1,
            type: "single_choice",
            selectedOptionId: "not-an-option",
          },
        },
        dependencies,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(dependencies.attempts.updateIfRevision).not.toHaveBeenCalled();
  });

  it("resumes with learner content only and per-item feedback", async () => {
    const saved = saveDomainResponse(createAttempt(), {
      response,
      expectedRevision: 0,
      at,
    });
    const dependencies = createDependencies({ attempt: saved });
    const result = await resumeActivityAttempt(
      {
        attemptId: saved.id,
        learnerUserId: saved.learnerUserId,
      },
      dependencies,
    );

    expect(result.activity).toEqual(content);
    expect(result.activity).not.toHaveProperty("evaluation");
    expect(result.feedback).toMatchObject({
      activityId: "activity-1",
      parts: [{ partId: "answer", correct: true }],
      explanation: "Correct.",
    });
  });

  it("completes with revision checks and revalidates access on completion retries", async () => {
    const saved = saveDomainResponse(createAttempt(), {
      response,
      expectedRevision: 0,
      at,
    });
    const dependencies = createDependencies({ attempt: saved });
    const completed = await completeAttempt(
      {
        learnerUserId: saved.learnerUserId,
        attemptId: saved.id,
        expectedRevision: 1,
      },
      dependencies,
    );
    expect(completed).toMatchObject({ status: "completed", revision: 2 });

    const alreadyCompleted = completeActivityAttempt(saved, {
      expectedRevision: 1,
      at,
      activity: learningActivity.content,
    });
    const retryDependencies = createDependencies({
      attempt: alreadyCompleted,
    });
    await completeAttempt(
      {
        learnerUserId: "learner-1",
        attemptId: alreadyCompleted.id,
        expectedRevision: 2,
      },
      retryDependencies,
    );
    expect(retryDependencies.activities.getForLearner).toHaveBeenCalledOnce();
  });

  it("returns concurrent completion and conflicts on a competing draft revision", async () => {
    const saved = saveDomainResponse(createAttempt(), {
      response,
      expectedRevision: 0,
      at,
    });
    const completed = completeActivityAttempt(saved, {
      expectedRevision: 1,
      at,
      activity: learningActivity.content,
    });
    const completedRace = createDependencies({
      attempt: saved,
      latestAttempt: completed,
      updateSucceeds: false,
    });
    await expect(
      completeAttempt(
        {
          learnerUserId: "learner-1",
          attemptId: saved.id,
          expectedRevision: 1,
        },
        completedRace,
      ),
    ).resolves.toMatchObject({ status: "completed", revision: 2 });
    expect(completedRace.activities.getForLearner).toHaveBeenCalledTimes(2);

    const competingDraft = saveDomainResponse(saved, {
      response,
      expectedRevision: 1,
      at,
    });
    const draftRace = createDependencies({
      attempt: saved,
      latestAttempt: competingDraft,
      updateSucceeds: false,
    });
    await expect(
      completeAttempt(
        {
          learnerUserId: "learner-1",
          attemptId: saved.id,
          expectedRevision: 1,
        },
        draftRace,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(draftRace.activities.getForLearner).toHaveBeenCalledTimes(2);
  });
});

it("keeps a media attempt open when completion verification is unavailable", async () => {
  const attempt = { ...createAttempt(), activityType: "listening" as const };
  const activity = createLearningActivity({
    content: {
      ...content,
      type: "listening",
      payload: {
        audio: { mediaId: "audio-1", version: 1 },
        instructions: "Listen carefully.",
      },
    },
  });
  const dependencies = createDependencies({
    attempt,
    activity: { activity, publishedVersionId },
  });
  await expect(
    completeAttempt(
      {
        attemptId: attempt.id,
        learnerUserId: attempt.learnerUserId,
        expectedRevision: attempt.revision,
      },
      dependencies,
    ),
  ).rejects.toMatchObject({ code: "UNAVAILABLE" });
  expect(dependencies.attempts.updateIfRevision).not.toHaveBeenCalled();
});
