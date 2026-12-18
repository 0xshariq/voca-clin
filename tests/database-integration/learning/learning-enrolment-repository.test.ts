import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase8Migrations } from "@/server/application/composition/phase-8-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  createLearningEnrolment,
  withdrawLearningEnrolment,
} from "@/server/modules/learning/domain/enrolment/learning-enrolment";
import {
  LearningEnrolmentMongoRepository,
  learningEnrolmentsCollectionName,
} from "@/server/modules/learning/infrastructure/persistence/mongodb/learning-enrolment-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

function createEnrolment(
  context:
    | { kind: "personal" }
    | {
        kind: "institutional";
        organizationId: string;
        assignmentId: string | null;
      } = { kind: "personal" },
) {
  return createLearningEnrolment({
    id: new ObjectId().toHexString(),
    learnerUserId: "learner-1",
    curriculumId: "curriculum-1",
    curriculumVersion: 2,
    context,
    at: new Date("2026-12-17T10:00:00.000Z"),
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

describe("learning enrolment persistence", () => {
  it("atomically returns one active enrollment for concurrent same-context requests", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    const [first, second] = await Promise.all([
      repository.createOrGetActive(createEnrolment()),
      repository.createOrGetActive(createEnrolment()),
    ]);

    expect([first.created, second.created].filter(Boolean)).toHaveLength(1);
    expect(first.enrolment.id).toBe(second.enrolment.id);
    await expect(
      repository.listActiveForLearner("learner-1"),
    ).resolves.toHaveLength(1);
  });

  it("keeps personal, institutional, and assignment contexts distinct", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    const contexts = [
      { kind: "personal" as const },
      {
        kind: "institutional" as const,
        organizationId: "organization-1",
        assignmentId: null,
      },
      {
        kind: "institutional" as const,
        organizationId: "organization-1",
        assignmentId: "assignment-1",
      },
      {
        kind: "institutional" as const,
        organizationId: "organization-1",
        assignmentId: "assignment-2",
      },
    ];

    const created = await Promise.all(
      contexts.map((context) =>
        repository.createOrGetActive(createEnrolment(context)),
      ),
    );
    expect(new Set(created.map(({ enrolment }) => enrolment.id)).size).toBe(4);
  });

  it("preserves withdrawn history and permits a new enrollment without reactivation", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    const original = createEnrolment();
    await repository.createOrGetActive(original);
    const withdrawn = withdrawLearningEnrolment(original, {
      actorUserId: original.learnerUserId,
      policy: "personal",
      at: new Date("2026-12-18T10:00:00.000Z"),
    });
    expect(
      await repository.updateLifecycle({
        enrolment: withdrawn,
        expectedRevision: original.revision,
      }),
    ).toBe(true);

    const replacement = await repository.createOrGetActive(createEnrolment());
    expect(replacement.created).toBe(true);
    expect(replacement.enrolment.id).not.toBe(original.id);
    expect(
      await repository.findByIdForLearner({
        enrolmentId: original.id,
        learnerUserId: original.learnerUserId,
      }),
    ).toMatchObject({ status: "withdrawn", withdrawnByUserId: "learner-1" });
  });

  it("preserves completed enrollments and their exact curriculum version", async () => {
    const original = createEnrolment();
    const database = getDatabase();
    await database.collection(learningEnrolmentsCollectionName).insertOne({
      _id: new ObjectId(original.id),
      learnerUserId: original.learnerUserId,
      curriculumId: original.curriculumId,
      curriculumVersion: original.curriculumVersion,
      learningGoalId: original.learningGoalId,
      context: {
        kind: "personal",
        organizationId: null,
        assignmentId: null,
      },
      status: "completed",
      revision: 1,
      enrolledAt: original.enrolledAt,
      updatedAt: new Date("2026-12-18T10:00:00.000Z"),
      completedAt: new Date("2026-12-18T10:00:00.000Z"),
      withdrawnAt: null,
      withdrawnByUserId: null,
    });
    const repository = new LearningEnrolmentMongoRepository(database);
    expect(await repository.findCompletedByIdentity(original)).toMatchObject({
      status: "completed",
      curriculumVersion: 2,
    });
  });
});
