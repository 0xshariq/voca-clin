import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase8Migrations } from "@/server/application/composition/phase-8-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  completeActivityAttempt,
  createActivityAttempt,
  saveActivityResponse,
} from "@/server/modules/learning/domain/activity/activity-attempt";
import type { ActivityContent } from "@/server/modules/learning/domain/activity/activity-content";
import { ActivityAttemptMongoRepository } from "@/server/modules/learning/infrastructure/persistence/mongodb/activity-attempt-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

const at = new Date("2026-12-17T10:00:00.000Z");
const activity: ActivityContent = {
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
};

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

function createAttempt(
  idempotencyKey = "start-1",
  startedAt = at,
  learnerUserId = "learner-1",
) {
  return createActivityAttempt({
    id: new ObjectId().toHexString(),
    learnerUserId,
    activity: {
      id: activity.id,
      version: activity.version,
      type: activity.type,
    },
    publishedVersionId: "published-activity-v1",
    learningEnrolmentId: "enrolment-1",
    idempotencyKey,
    at: startedAt,
  });
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(getDatabase(), phase8Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("activity attempt persistence", () => {
  it("atomically returns the existing attempt for a repeated start key", async () => {
    const repository = new ActivityAttemptMongoRepository(getDatabase());
    const [first, second] = await Promise.all([
      repository.createOrGet(createAttempt()),
      repository.createOrGet(createAttempt()),
    ]);

    expect([first.created, second.created].filter(Boolean)).toHaveLength(1);
    expect(first.attempt.id).toBe(second.attempt.id);
  });

  it("saves responses with compare-and-set revision checks and completes once", async () => {
    const repository = new ActivityAttemptMongoRepository(getDatabase());
    const initial = createAttempt();
    await repository.createOrGet(initial);
    const saved = saveActivityResponse(initial, {
      response: {
        schemaVersion: 1,
        type: "single_choice",
        selectedOptionId: "a",
      },
      expectedRevision: 0,
      at: new Date(at.getTime() + 1_000),
    });
    expect(
      await repository.updateIfRevision({
        attempt: saved,
        expectedRevision: 0,
      }),
    ).toBe(true);

    const resumed = await repository.findByIdForLearner({
      attemptId: initial.id,
      learnerUserId: initial.learnerUserId,
    });
    expect(resumed).toMatchObject({
      revision: 1,
      response: { type: "single_choice" },
    });
    if (!resumed) throw new Error("Attempt should have resumed.");

    const completed = completeActivityAttempt(resumed, {
      expectedRevision: 1,
      at: new Date(at.getTime() + 2_000),
      activity,
    });
    expect(
      await repository.updateIfRevision({
        attempt: completed,
        expectedRevision: 1,
      }),
    ).toBe(true);
    expect(
      await repository.updateIfRevision({
        attempt: saved,
        expectedRevision: 0,
      }),
    ).toBe(false);
    const later = createAttempt("retry", new Date(at.getTime() + 3000));
    await repository.createOrGet(later);
    const context = {
      learnerUserId: initial.learnerUserId,
      activityId: initial.activityId,
      activityVersion: initial.activityVersion,
      publishedVersionId: initial.publishedVersionId,
      learningEnrolmentId: initial.learningEnrolmentId,
      organizationAssignmentId: null,
    };
    expect((await repository.findLatestForActivity(context))?.id).toBe(
      later.id,
    );
    expect(await repository.hasCompletedActivity(context)).toBe(true);
    for (const mismatch of [
      { learnerUserId: "other" },
      { learningEnrolmentId: "other" },
      { publishedVersionId: "other" },
      { activityVersion: 2 },
      { organizationAssignmentId: "other" },
    ]) {
      expect(
        await repository.hasCompletedActivity({ ...context, ...mismatch }),
      ).toBe(false);
    }
  });

  it("does not expose attempts to another learner", async () => {
    const repository = new ActivityAttemptMongoRepository(getDatabase());
    const attempt = createAttempt();
    await repository.createOrGet(attempt);

    expect(
      await repository.findByIdForLearner({
        attemptId: attempt.id,
        learnerUserId: "learner-2",
      }),
    ).toBeNull();
  });

  it("finds the latest attempt only within the exact learner and activity context", async () => {
    const repository = new ActivityAttemptMongoRepository(getDatabase());
    const earlier = createAttempt();
    const later = createAttempt("start-2", new Date(at.getTime() + 1_000));
    const otherLearner = createAttempt(
      "start-3",
      new Date(at.getTime() + 2_000),
      "learner-2",
    );
    await Promise.all([
      repository.createOrGet(earlier),
      repository.createOrGet(later),
      repository.createOrGet(otherLearner),
    ]);

    await expect(
      repository.findLatestForActivity({
        learnerUserId: "learner-1",
        activityId: activity.id,
        activityVersion: activity.version,
        publishedVersionId: "published-activity-v1",
        learningEnrolmentId: "enrolment-1",
        organizationAssignmentId: null,
      }),
    ).resolves.toMatchObject({ id: later.id });
  });
});
