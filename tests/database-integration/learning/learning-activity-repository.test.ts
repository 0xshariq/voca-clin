import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase8Migrations } from "@/server/application/composition/phase-8-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { createActivityAttempt } from "@/server/modules/learning/domain/activity/activity-attempt";
import {
  createLearningActivity,
  LearningActivityVersionConflictError,
} from "@/server/modules/learning/domain/activity/learning-activity";
import { ActivityAttemptMongoRepository } from "@/server/modules/learning/infrastructure/persistence/mongodb/activity-attempt-mongo-repository";
import { LearningActivityMongoRepository } from "@/server/modules/learning/infrastructure/persistence/mongodb/learning-activity-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

const at = new Date("2026-12-17T10:00:00.000Z");

function createActivity(input: {
  id?: string;
  version?: number;
  title?: string;
}) {
  return createLearningActivity({
    content: {
      schemaVersion: 1,
      id: input.id ?? "activity-1",
      version: input.version ?? 1,
      type: "reading",
      title: input.title ?? "Approved reading",
      skills: ["reading"],
      payload: {
        blocks: [{ type: "paragraph", text: "Approved reading text." }],
      },
    },
  });
}

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(getDatabase(), phase8Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("learning activity version persistence", () => {
  it("resolves opaque publication IDs to exact numeric activity versions", async () => {
    const repository = new LearningActivityMongoRepository(getDatabase());
    await repository.registerVersion({
      activity: createActivity({ version: 1, title: "First version" }),
      publishedVersionId: "opaque:release-a",
    });
    await repository.registerVersion({
      activity: createActivity({ version: 2, title: "Second version" }),
      publishedVersionId: "opaque:release-b",
    });
    await repository.registerVersion({
      activity: createActivity({ id: "activity-2" }),
      publishedVersionId: "opaque:release-c",
    });

    await expect(
      repository.findByPublishedVersion({
        activityId: "activity-1",
        publishedVersionId: "opaque:release-a",
      }),
    ).resolves.toMatchObject({
      publishedVersionId: "opaque:release-a",
      activity: {
        content: { id: "activity-1", version: 1, title: "First version" },
      },
    });
    await expect(
      repository.findByPublishedVersion({
        activityId: "activity-1",
        publishedVersionId: "1",
      }),
    ).resolves.toBeNull();
    await expect(repository.listActivityIds({ limit: 10 })).resolves.toEqual([
      "activity-1",
      "activity-2",
    ]);
    await expect(
      repository.listActivityIds({ afterActivityId: "activity-1", limit: 10 }),
    ).resolves.toEqual(["activity-2"]);
  });

  it("is idempotent for the same mapping and rejects either side being remapped", async () => {
    const repository = new LearningActivityMongoRepository(getDatabase());
    const original = {
      activity: createActivity({ version: 1 }),
      publishedVersionId: "opaque:release-a",
    };
    await expect(repository.registerVersion(original)).resolves.toMatchObject({
      created: true,
    });
    await expect(repository.registerVersion(original)).resolves.toMatchObject({
      created: false,
    });
    await expect(
      repository.registerVersion({
        activity: createActivity({ version: 2 }),
        publishedVersionId: "opaque:release-a",
      }),
    ).rejects.toBeInstanceOf(LearningActivityVersionConflictError);
    await expect(
      repository.registerVersion({
        activity: createActivity({ version: 1, title: "Changed content" }),
        publishedVersionId: "opaque:release-b",
      }),
    ).rejects.toBeInstanceOf(LearningActivityVersionConflictError);
  });

  it("rejects concurrent conflicting publication mappings instead of choosing one", async () => {
    const repository = new LearningActivityMongoRepository(getDatabase());
    const outcomes = await Promise.allSettled([
      repository.registerVersion({
        activity: createActivity({ version: 1, title: "First publication" }),
        publishedVersionId: "opaque:concurrent",
      }),
      repository.registerVersion({
        activity: createActivity({
          version: 2,
          title: "Conflicting publication",
        }),
        publishedVersionId: "opaque:concurrent",
      }),
    ]);

    expect(
      outcomes.filter(({ status }) => status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      outcomes.filter(
        (outcome) =>
          outcome.status === "rejected" &&
          outcome.reason instanceof LearningActivityVersionConflictError,
      ),
    ).toHaveLength(1);
  });

  it("keeps historical activity mappings and attempt references after a newer version is added", async () => {
    const activities = new LearningActivityMongoRepository(getDatabase());
    const attempts = new ActivityAttemptMongoRepository(getDatabase());
    const original = {
      activity: createActivity({ version: 1, title: "Historical content" }),
      publishedVersionId: "opaque:history-v1",
    };
    await activities.registerVersion(original);
    const attempt = createActivityAttempt({
      id: new ObjectId().toHexString(),
      learnerUserId: "learner-1",
      activity: {
        id: original.activity.content.id,
        version: original.activity.content.version,
        type: original.activity.content.type,
      },
      publishedVersionId: original.publishedVersionId,
      learningEnrolmentId: "enrolment-1",
      idempotencyKey: "attempt-v1",
      at,
    });
    await attempts.createOrGet(attempt);

    await activities.registerVersion({
      activity: createActivity({ version: 2, title: "New content" }),
      publishedVersionId: "opaque:history-v2",
    });

    await expect(
      activities.findByPublishedVersion({
        activityId: "activity-1",
        publishedVersionId: "opaque:history-v1",
      }),
    ).resolves.toMatchObject({
      activity: {
        content: { version: 1, title: "Historical content" },
      },
    });
    await expect(
      attempts.findByIdForLearner({
        attemptId: attempt.id,
        learnerUserId: attempt.learnerUserId,
      }),
    ).resolves.toMatchObject({
      activityVersion: 1,
      publishedVersionId: "opaque:history-v1",
    });
  });

  it("rejects persisted documents whose mapped identity disagrees with their payload", async () => {
    await getDatabase()
      .collection("learning_activities")
      .insertOne({
        _id: new ObjectId(),
        activityId: "activity-1",
        activityVersion: 2,
        publishedVersionId: "opaque:bad",
        content: createActivity({ version: 1 }).content,
        evaluation: null,
      });

    await expect(
      new LearningActivityMongoRepository(getDatabase()).findByPublishedVersion(
        {
          activityId: "activity-1",
          publishedVersionId: "opaque:bad",
        },
      ),
    ).rejects.toThrow(
      "Persisted activity identity does not match its payload.",
    );
  });
});
