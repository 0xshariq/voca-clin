import { describe, expect, it } from "vitest";
import {
  ActivityAttemptConflictError,
  ActivityAttemptInvariantError,
  completeActivityAttempt,
  createActivityAttempt,
  isActivityResponseValidForActivity,
  saveActivityResponse,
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
  answerKey: { correctOptionId: "a" },
} as const;

function createAttempt() {
  return createActivityAttempt({
    id: "attempt-1",
    learnerUserId: "learner-1",
    activity: { id: "activity-1", version: 1, type: "single_choice" },
    publishedVersionId: "lesson-version-opaque-1",
    learningEnrolmentId: "enrolment-1",
    organizationAssignmentId: "assignment-1",
    idempotencyKey: "start-1",
    at,
  });
}

describe("activity attempt lifecycle", () => {
  it("preserves learner and organization context while saving a response", () => {
    const attempt = createAttempt();
    const updated = saveActivityResponse(attempt, {
      response: {
        schemaVersion: 1,
        type: "single_choice",
        selectedOptionId: "a",
      },
      expectedRevision: 0,
      at: new Date(at.getTime() + 1_000),
    });

    expect(updated).toMatchObject({
      learnerUserId: "learner-1",
      learningEnrolmentId: "enrolment-1",
      organizationAssignmentId: "assignment-1",
      revision: 1,
      status: "in_progress",
    });
  });

  it("rejects stale and mismatched responses", () => {
    const attempt = createAttempt();
    expect(() =>
      saveActivityResponse(attempt, {
        response: {
          schemaVersion: 1,
          type: "single_choice",
          selectedOptionId: "a",
        },
        expectedRevision: 1,
        at,
      }),
    ).toThrow(ActivityAttemptConflictError);
    expect(() =>
      saveActivityResponse(attempt, {
        response: {
          schemaVersion: 1,
          type: "true_false",
          answer: true,
        },
        expectedRevision: 0,
        at,
      }),
    ).toThrow(ActivityAttemptInvariantError);
  });

  it("completes only a valid response and treats retries as idempotent", () => {
    const activity = createLearningActivity({ content, evaluation });
    const saved = saveActivityResponse(createAttempt(), {
      response: {
        schemaVersion: 1,
        type: "single_choice",
        selectedOptionId: "a",
      },
      expectedRevision: 0,
      at,
    });
    const completed = completeActivityAttempt(saved, {
      expectedRevision: 1,
      at: new Date(at.getTime() + 2_000),
      activity: activity.content,
    });

    expect(completed).toMatchObject({
      status: "completed",
      revision: 2,
      completedAt: new Date(at.getTime() + 2_000),
    });
    expect(
      completeActivityAttempt(completed, {
        expectedRevision: 0,
        at,
        activity: activity.content,
      }),
    ).toBe(completed);
  });

  it("does not complete incomplete or wrong-version activities", () => {
    const activity = createLearningActivity({ content, evaluation });
    const attempt = createAttempt();
    expect(() =>
      completeActivityAttempt(attempt, {
        expectedRevision: 0,
        at,
        activity: activity.content,
      }),
    ).toThrow(ActivityAttemptInvariantError);

    const saved = saveActivityResponse(attempt, {
      response: {
        schemaVersion: 1,
        type: "single_choice",
        selectedOptionId: "a",
      },
      expectedRevision: 0,
      at,
    });
    expect(() =>
      completeActivityAttempt(saved, {
        expectedRevision: 1,
        at,
        activity: { ...activity.content, version: 2 },
      }),
    ).toThrow(ActivityAttemptInvariantError);
  });

  it("enforces configured response limits on save and completion", () => {
    const textActivity = createLearningActivity({
      content: {
        schemaVersion: 1,
        id: "text-activity",
        version: 1,
        type: "extended_response",
        title: "Explain",
        skills: ["writing"],
        payload: {
          prompt: "Explain your answer.",
          responseConstraints: { minLength: 3, maxLength: 5 },
        },
      },
    }).content;
    const textAttempt = createActivityAttempt({
      id: "attempt-text",
      learnerUserId: "learner-1",
      activity: {
        id: textActivity.id,
        version: textActivity.version,
        type: textActivity.type,
      },
      publishedVersionId: "text-version",
      idempotencyKey: "text-start",
      at,
    });
    const tooLongResponse = {
      schemaVersion: 1,
      type: "extended_response",
      text: "123456",
    } as const;
    expect(
      isActivityResponseValidForActivity(textActivity, tooLongResponse),
    ).toBe(false);

    const belowMinimumDraft = saveActivityResponse(textAttempt, {
      response: { ...tooLongResponse, text: "12" },
      expectedRevision: 0,
      at,
    });
    expect(() =>
      completeActivityAttempt(belowMinimumDraft, {
        expectedRevision: 1,
        at,
        activity: textActivity,
      }),
    ).toThrow(ActivityAttemptInvariantError);
  });
});
