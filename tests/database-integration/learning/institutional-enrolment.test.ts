import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase13Migrations } from "@/server/application/composition/phase-13-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  ActivityAttemptMongoRepository,
  completeLearningEnrolment,
  createActivityAttempt,
  createLearningEnrolment,
  LearningEnrolmentMongoRepository,
  provisionInstitutionalEnrolment,
} from "@/server/modules/learning";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}

const at = new Date("2026-12-27T06:00:00.000Z");
const published = { isPublishedVersion: async () => true };

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, phase13Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("institutional learning enrolments", () => {
  it("provisions assignment enrolments idempotently and keeps them separate from personal enrolments", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    const input = {
      learnerUserId: "learner-1",
      curriculumId: "course-1",
      curriculumVersion: 2,
      organizationId: "org-1",
      assignmentId: "assignment-1",
      at,
    };
    await expect(
      provisionInstitutionalEnrolment(
        { ...input, id: randomBytes(12).toString("hex") },
        { curricula: published, enrolments: repository },
      ),
    ).resolves.toBe("created");
    await expect(
      provisionInstitutionalEnrolment(
        { ...input, id: randomBytes(12).toString("hex") },
        { curricula: published, enrolments: repository },
      ),
    ).resolves.toBe("existing");

    // The same learner and curriculum version keeps a separate personal enrolment.
    const personal = createLearningEnrolment({
      id: randomBytes(12).toString("hex"),
      learnerUserId: "learner-1",
      curriculumId: "course-1",
      curriculumVersion: 2,
      context: { kind: "personal" },
      at,
    });
    await repository.createOrGetActive(personal);

    const all = await repository.listForLearner("learner-1");
    expect(all).toHaveLength(2);
    const institutional = await repository.listInstitutionalForOrganization({
      organizationId: "org-1",
    });
    expect(institutional).toHaveLength(1);
    expect(institutional[0].context).toEqual({
      kind: "institutional",
      organizationId: "org-1",
      assignmentId: "assignment-1",
    });
    const counts = await repository.countInstitutional();
    expect(counts).toEqual({ total: 1, completed: 0 });
  });

  it("completes institutional enrolments under the R10 rule without creating personal records", async () => {
    const repository = new LearningEnrolmentMongoRepository(getDatabase());
    await provisionInstitutionalEnrolment(
      {
        learnerUserId: "learner-1",
        curriculumId: "course-1",
        curriculumVersion: 2,
        organizationId: "org-1",
        assignmentId: "assignment-1",
        id: randomBytes(12).toString("hex"),
        at,
      },
      { curricula: published, enrolments: repository },
    );
    const [enrolment] = await repository.listInstitutionalForOrganization({
      organizationId: "org-1",
    });
    const completed = completeLearningEnrolment(enrolment, {
      at: new Date(at.getTime() + 60_000),
    });
    expect(
      await repository.updateLifecycle({
        enrolment: completed,
        expectedRevision: 0,
      }),
    ).toBe(true);
    const stored = await repository.findByIdForLearner({
      enrolmentId: enrolment.id,
      learnerUserId: "learner-1",
    });
    expect(stored?.status).toBe("completed");
    expect(await repository.countInstitutional()).toEqual({
      total: 1,
      completed: 1,
    });
    // Completing is idempotent as a terminal state: a second transition conflicts.
    expect(
      await repository.updateLifecycle({
        enrolment: completed,
        expectedRevision: 0,
      }),
    ).toBe(false);
  });

  it("detects whether an activity attempt started before the deadline", async () => {
    const database = getDatabase();
    const attempts = new ActivityAttemptMongoRepository(database);
    const enrolmentId = new ObjectId().toHexString();
    const attempt = createActivityAttempt({
      id: randomBytes(12).toString("hex"),
      learnerUserId: "learner-1",
      activity: { id: "activity-1", version: 1, type: "reading" },
      publishedVersionId: "activity-version-1",
      learningEnrolmentId: enrolmentId,
      organizationAssignmentId: "assignment-1",
      idempotencyKey: "start-1",
      at: new Date("2026-12-20T10:00:00.000Z"),
    });
    await attempts.createOrGet(attempt);
    expect(
      await attempts.hasAttemptStartedBefore({
        learnerUserId: "learner-1",
        learningEnrolmentId: enrolmentId,
        before: new Date("2026-12-20T09:00:00.000Z"),
      }),
    ).toBe(false);
    expect(
      await attempts.hasAttemptStartedBefore({
        learnerUserId: "learner-1",
        learningEnrolmentId: enrolmentId,
        before: new Date("2026-12-20T12:00:00.000Z"),
      }),
    ).toBe(true);
    // A provisioned enrolment with no attempts is not proof of starting.
    expect(
      await attempts.hasAttemptStartedBefore({
        learnerUserId: "learner-1",
        learningEnrolmentId: new ObjectId().toHexString(),
        before: new Date("2026-12-20T12:00:00.000Z"),
      }),
    ).toBe(false);
  });
});
