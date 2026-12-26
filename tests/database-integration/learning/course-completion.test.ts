import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase12Migrations } from "@/server/application/composition/phase-12-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  completeActivityAttempt,
  createActivityAttempt,
  saveActivityResponse,
} from "@/server/modules/learning/domain/activity/activity-attempt";
import type { ActivityContent } from "@/server/modules/learning/domain/activity/activity-content";
import {
  completeLearningEnrolment,
  createLearningEnrolment,
} from "@/server/modules/learning/domain/enrolment/learning-enrolment";
import { ActivityAttemptMongoRepository } from "@/server/modules/learning/infrastructure/persistence/mongodb/activity-attempt-mongo-repository";
import { LearningEnrolmentMongoRepository } from "@/server/modules/learning/infrastructure/persistence/mongodb/learning-enrolment-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

const enrolledAt = new Date("2026-12-20T10:00:00.000Z");
const completionAt = new Date("2026-12-25T10:00:00.000Z");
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

function createEnrolment(enrolmentId: string, learnerUserId = "learner-1") {
  return createLearningEnrolment({
    id: enrolmentId,
    learnerUserId,
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    context: { kind: "personal" },
    at: enrolledAt,
  });
}

async function completeAttemptFor(
  repository: ActivityAttemptMongoRepository,
  options: {
    idempotencyKey: string;
    learningEnrolmentId: string;
    learnerUserId?: string;
    completedAt: Date;
    activityId?: string;
    publishedVersionId?: string;
  },
) {
  const learnerUserId = options.learnerUserId ?? "learner-1";
  const startedAt = new Date(options.completedAt.getTime() - 60_000);
  const attempt = createActivityAttempt({
    id: new ObjectId().toHexString(),
    learnerUserId,
    activity: {
      id: options.activityId ?? activity.id,
      version: activity.version,
      type: activity.type,
    },
    publishedVersionId:
      options.publishedVersionId ??
      `${options.activityId ?? activity.id}-published-v1`,
    learningEnrolmentId: options.learningEnrolmentId,
    idempotencyKey: options.idempotencyKey,
    at: startedAt,
  });
  await repository.createOrGet(attempt);
  const saved = saveActivityResponse(attempt, {
    response: {
      schemaVersion: 1,
      type: "single_choice",
      selectedOptionId: "a",
    },
    expectedRevision: 0,
    at: new Date(startedAt.getTime() + 1_000),
  });
  if (
    !(await repository.updateIfRevision({
      attempt: saved,
      expectedRevision: 0,
    }))
  ) {
    throw new Error("The saved attempt should persist.");
  }
  const completed = completeActivityAttempt(saved, {
    expectedRevision: 1,
    at: options.completedAt,
    activity: {
      ...activity,
      id: options.activityId ?? activity.id,
    },
  });
  if (
    !(await repository.updateIfRevision({
      attempt: completed,
      expectedRevision: 1,
    }))
  ) {
    throw new Error("The completed attempt should persist.");
  }
  return completed;
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(getDatabase(), phase12Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("learning completion persistence", () => {
  it("completes an active enrolment once with compare-and-set and lists completed enrolments", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    const enrolment = createEnrolment(new ObjectId().toHexString());
    await repository.createOrGetActive(enrolment);

    const completed = completeLearningEnrolment(enrolment, {
      at: completionAt,
    });
    expect(
      await repository.updateLifecycle({
        enrolment: completed,
        expectedRevision: 0,
      }),
    ).toBe(true);
    expect(
      await repository.updateLifecycle({
        enrolment: completed,
        expectedRevision: 0,
      }),
    ).toBe(false);

    const listed = await repository.listCompletedForLearner("learner-1");
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      id: enrolment.id,
      status: "completed",
      completedAt: completionAt,
      revision: 1,
    });
    expect(await repository.listActiveForLearner("learner-1")).toHaveLength(0);
    expect(await repository.listCompletedForLearner("learner-2")).toHaveLength(
      0,
    );
  });

  it("lists completed attempts for an enrolment and summarizes all-time, daily and recent activity", async () => {
    const enrolmentRepository = new LearningEnrolmentMongoRepository(
      getDatabase(),
    );
    const attemptRepository = new ActivityAttemptMongoRepository(getDatabase());
    const enrolment = createEnrolment(new ObjectId().toHexString());
    await enrolmentRepository.createOrGetActive(enrolment);
    const otherEnrolment = createEnrolment(new ObjectId().toHexString());
    await enrolmentRepository.createOrGetActive(otherEnrolment);

    await completeAttemptFor(attemptRepository, {
      idempotencyKey: "attempt-1",
      learningEnrolmentId: enrolment.id,
      completedAt: new Date("2026-12-24T23:30:00.000Z"),
      publishedVersionId: "pub-1",
    });
    await completeAttemptFor(attemptRepository, {
      idempotencyKey: "attempt-2",
      learningEnrolmentId: enrolment.id,
      completedAt: new Date("2026-12-25T08:00:00.000Z"),
      activityId: "activity-2",
      publishedVersionId: "pub-2",
    });
    await completeAttemptFor(attemptRepository, {
      idempotencyKey: "attempt-other",
      learningEnrolmentId: otherEnrolment.id,
      completedAt: new Date("2026-12-25T09:00:00.000Z"),
      activityId: "activity-3",
      publishedVersionId: "pub-3",
    });
    await completeAttemptFor(attemptRepository, {
      idempotencyKey: "attempt-other-learner",
      learningEnrolmentId: enrolment.id,
      learnerUserId: "learner-2",
      completedAt: new Date("2026-12-25T09:30:00.000Z"),
      activityId: "activity-4",
      publishedVersionId: "pub-4",
    });

    const forEnrolment = await attemptRepository.listCompletedForEnrolment({
      learnerUserId: "learner-1",
      learningEnrolmentId: enrolment.id,
    });
    expect(forEnrolment).toHaveLength(2);
    expect(forEnrolment.map((attempt) => attempt.activityId).sort()).toEqual([
      "activity-1",
      "activity-2",
    ]);
    expect(forEnrolment[0]).toMatchObject({
      learnerUserId: "learner-1",
      learningEnrolmentId: enrolment.id,
      organizationAssignmentId: null,
      activityType: "single_choice",
    });

    const summary = await attemptRepository.summarizeCompletedForLearner({
      learnerUserId: "learner-1",
      since: new Date("2026-12-20T00:00:00.000Z"),
      recentLimit: 2,
    });
    expect(summary.totalCompleted).toBe(3);
    expect(summary.readingCompleted).toBe(0);
    expect(summary.dailyCounts).toEqual([
      { date: "2026-12-24", count: 1 },
      { date: "2026-12-25", count: 2 },
    ]);
    expect(summary.recent).toHaveLength(2);
    expect(summary.recent[0]?.completedAt).toEqual(
      new Date("2026-12-25T09:00:00.000Z"),
    );
    expect(summary.recent[1]?.completedAt).toEqual(
      new Date("2026-12-25T08:00:00.000Z"),
    );
  });
});
