import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase9Migrations } from "@/server/application/composition/phase-9-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { associateLearningRecordWithGoal } from "@/server/modules/learner-profile-goals/application/goals/associate-learning-record-with-goal";
import {
  archiveLearningGoal,
  createLearningGoal,
} from "@/server/modules/learner-profile-goals/domain/goals/learning-goal";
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
    const lookup = { goalId: goal.id, learnerUserId };
    const mutation = {
      ...lookup,
      expectedRevision: goal.revision,
      title: "Edited title",
    };
    expect(await goals.findByIdForLearner(lookup)).toEqual(goal);
    expect(await goals.findByIdForLearner(mutation)).toEqual(goal);
    expect(
      await goals.findByIdForLearner({ ...mutation, learnerUserId: "other" }),
    ).toBeNull();

    const checkpoint = await evidence.acquireCheckpointLease({
      learnerUserId,
      token: "initial",
      at: new Date(),
      expiresAt: new Date(Date.now() + 60000),
    });
    if (!checkpoint) throw new Error("Expected a lease");
    const lease = { token: "initial", generation: checkpoint.revision };
    const item = createEvidence();
    expect(await evidence.createOrGet(item, lease)).toBe(true);
    expect(
      await evidence.createOrGet({ ...item, id: randomUUID() }, lease),
    ).toBe(false);
    const newerItem = {
      ...createEvidence(),
      sourceAttemptId: "attempt-phase9-2",
      occurredAt: new Date(at.getTime() + 2_000),
      recordedAt: new Date(at.getTime() + 2_000),
    };
    expect(await evidence.createOrGet(newerItem, lease)).toBe(true);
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

  it("allows a retry to repair a failure and ignores late writes from the expired lease", async () => {
    if (!testDatabase) throw new Error("The isolated database is unavailable.");
    const evidence = new ProgressEvidenceMongoRepository(testDatabase.database);
    const acquire = (token: string, time: Date) =>
      evidence.acquireCheckpointLease({
        learnerUserId,
        token,
        at: time,
        expiresAt: new Date(time.getTime() + 1000),
      });
    const first = await acquire("first", at);
    if (!first) throw new Error("Expected first lease");
    const failure = {
      learnerUserId,
      sourceAttemptId: "attempt",
      state: "failed",
      reason: "processing_error",
      updatedAt: at,
    } as const;
    await evidence.upsertProcessingState(failure, first.revision);
    const later = new Date(at.getTime() + 1100);
    const retry = await acquire("retry", later);
    if (!retry) throw new Error("Expected replacement lease");
    expect(retry.revision).toBeGreaterThan(first.revision);
    const success = {
      ...failure,
      state: "recorded",
      reason: null,
      updatedAt: later,
    } as const;
    await evidence.upsertProcessingState(success, retry.revision);
    await evidence.upsertProcessingState(
      { ...failure, updatedAt: new Date(later.getTime() + 500) },
      first.revision,
    );
    expect(
      await evidence.listProcessingStates({ learnerUserId, limit: 10 }),
    ).toEqual([success]);
  });

  it("rejects publication after lease handoff even when the successor failed", async () => {
    if (!testDatabase) throw new Error("The isolated database is unavailable.");
    const evidence = new ProgressEvidenceMongoRepository(testDatabase.database);
    const item = createEvidence();
    const now = new Date();
    const first = await evidence.acquireCheckpointLease({
      learnerUserId,
      token: "old",
      at: new Date(now.getTime() - 60000),
      expiresAt: new Date(now.getTime() - 1000),
    });
    if (!first) throw new Error("Expected original lease");
    const stale = { token: "old", generation: first.revision };
    await expect(evidence.createOrGet(item, stale)).rejects.toThrow(/lease/);
    const second = await evidence.acquireCheckpointLease({
      learnerUserId,
      token: "new",
      at: now,
      expiresAt: new Date(now.getTime() + 60000),
    });
    if (!second) throw new Error("Expected replacement lease");
    await evidence.upsertProcessingState(
      {
        learnerUserId,
        sourceAttemptId: item.sourceAttemptId,
        state: "failed",
        reason: "processing_error",
        updatedAt: now,
      },
      second.revision,
    );
    await expect(evidence.createOrGet(item, stale)).rejects.toThrow(/lease/);
    await expect(
      evidence.createOrGet(item, { token: "new", generation: first.revision }),
    ).rejects.toThrow(/lease/);
    await expect(
      evidence.createOrGet(item, { token: "old", generation: second.revision }),
    ).rejects.toThrow(/lease/);
    expect(await evidence.listForLearner({ learnerUserId, limit: 10 })).toEqual(
      [],
    );
    expect(
      await evidence.findByIdForLearner({ learnerUserId, evidenceId: item.id }),
    ).toBeNull();
  });

  it("rejects a link when the goal is archived during record authorization", async () => {
    if (!testDatabase) throw new Error("The isolated database is unavailable.");
    const goals = new LearningGoalMongoRepository(testDatabase.database);
    const associations = new GoalLearningAssociationMongoRepository(
      testDatabase.database,
    );
    const goal = createLearningGoal({
      id: randomUUID(),
      learnerUserId,
      title: "Reading",
      at,
    });
    await goals.create(goal);
    const owner = { learnerUserId, goalId: goal.id };
    await expect(
      associateLearningRecordWithGoal(
        { ...owner, record: { type: "enrolment", id: "course" } },
        {
          goals,
          associations,
          authorizer: {
            async canAssociate() {
              expect(
                await goals.updateIfRevision({
                  goal: archiveLearningGoal(
                    goal,
                    goal.revision,
                    new Date(at.getTime() + 1),
                  ),
                  expectedRevision: goal.revision,
                }),
              ).toBe(true);
              return true;
            },
          },
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await associations.listForGoal(owner)).toEqual([]);
  });
});
