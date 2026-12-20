import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase9Migrations } from "@/server/application/composition/phase-9-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { createLearningGoal } from "@/server/modules/learner-profile-goals/domain/goals/learning-goal";
import {
  GoalLearningAssociationMongoRepository,
  LearningGoalMongoRepository,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb";
import type { ProgressEvidence } from "@/server/modules/progress-competencies/domain/evidence/progress-evidence";
import { ProgressEvidenceMongoRepository } from "@/server/modules/progress-competencies/infrastructure/persistence/mongodb/progress-evidence-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;

const learnerUserId = "learner-phase9";
const competencyId = "01234567-89ab-4cde-8fab-0123456789ab";
const at = new Date("2026-12-19T10:00:00.000Z");

function createEvidence(): ProgressEvidence {
  return {
    id: randomUUID(),
    learnerUserId,
    sourceModule: "learning",
    sourceType: "activity_attempt",
    sourceAttemptId: "attempt-phase9-1",
    sourceActivityId: "activity-phase9-1",
    sourceActivityVersion: 1,
    sourcePublishedVersionId: "published-phase9-1",
    activityType: "reading",
    enrollmentId: "enrolment-phase9-1",
    assignmentId: null,
    competencyId,
    competencyVersion: 1,
    mappingId: "mapping-phase9-1",
    mappingRevision: 1,
    skill: "reading",
    itemId: null,
    classification: "participation",
    outcome: null,
    occurredAt: at,
    recordedAt: at,
  };
}

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, phase9Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("Phase 9 progress repositories", () => {
  it("deduplicates evidence and preserves goal association revocation history", async () => {
    if (!testDatabase) throw new Error("The isolated database is unavailable.");
    const database = testDatabase.database;
    const goals = new LearningGoalMongoRepository(database);
    const associations = new GoalLearningAssociationMongoRepository(database);
    const evidence = new ProgressEvidenceMongoRepository(database);
    const goal = createLearningGoal({
      id: randomUUID(),
      learnerUserId,
      title: "Practice reading",
      at,
    });
    await goals.create(goal);

    const item = createEvidence();
    expect(await evidence.createOrGet(item)).toBe(true);
    expect(await evidence.createOrGet({ ...item, id: randomUUID() })).toBe(
      false,
    );
    const newerItem = {
      ...createEvidence(),
      sourceAttemptId: "attempt-phase9-2",
      occurredAt: new Date(at.getTime() + 2_000),
      recordedAt: new Date(at.getTime() + 2_000),
    };
    expect(await evidence.createOrGet(newerItem)).toBe(true);
    expect(
      await evidence.findByIdForLearner({
        evidenceId: item.id,
        learnerUserId: "another-learner",
      }),
    ).toBeNull();

    const association = {
      id: randomUUID(),
      learnerUserId,
      goalId: goal.id,
      resourceType: "progress_evidence" as const,
      resourceId: item.id,
      createdAt: at,
      revokedAt: null,
    };
    expect((await associations.createOrGet(association)).created).toBe(true);
    expect(
      (
        await associations.createOrGet({
          ...association,
          id: randomUUID(),
        })
      ).created,
    ).toBe(false);

    expect(
      await associations.revoke({
        goalId: goal.id,
        learnerUserId,
        associationId: association.id,
        at: new Date(at.getTime() + 1_000),
      }),
    ).toBe(true);
    expect(
      (
        await associations.createOrGet({
          ...association,
          id: randomUUID(),
          createdAt: new Date(at.getTime() + 2_000),
        })
      ).created,
    ).toBe(true);

    const history = await associations.listForGoal({
      goalId: goal.id,
      learnerUserId,
    });
    expect(history).toHaveLength(2);
    expect(history.filter((entry) => entry.revokedAt !== null)).toHaveLength(1);
    const recent = await evidence.listForLearner({ learnerUserId, limit: 1 });
    expect(recent).toMatchObject([{ sourceAttemptId: "attempt-phase9-2" }]);
    await expect(
      evidence.listForLearner({
        learnerUserId,
        before: {
          occurredAt: newerItem.occurredAt,
          id: newerItem.id,
        },
        limit: 1,
      }),
    ).resolves.toMatchObject([{ sourceAttemptId: "attempt-phase9-1" }]);
    expect(
      await evidence.listForLearner({ learnerUserId, limit: 10 }),
    ).toHaveLength(2);
  });
});
