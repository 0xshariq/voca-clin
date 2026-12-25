import { afterAll, beforeAll, expect, it } from "vitest";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import {
  EvaluationMongoRepository,
  evaluateObjectiveResponses,
  evaluationMigrations,
} from "@/server/modules/evaluation";
import { fixture, uuid } from "../../fixtures/examination";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let test: Awaited<ReturnType<typeof createMongoTestDatabase>>;

beforeAll(async () => {
  test = await createMongoTestDatabase();
  await runMigrations(test.database, [
    ...auditOversightMigrations,
    ...evaluationMigrations,
  ]);
}, 60000);

afterAll(async () => {
  await test?.close();
}, 30000);

it("creates one isolated result, replays it unchanged and retains correction history", async () => {
  const { attempt, version } = fixture();
  const submitted = {
    ...attempt,
    status: "submitted" as const,
    submitted: 2000,
    state: { ...attempt.state, answers: [["true"]] },
  };
  const result = evaluateObjectiveResponses({
    attempt: submitted,
    examination: version,
    now: new Date(3000),
  });
  expect(result).not.toBeNull();
  if (result === null) throw new Error("Expected an objective result.");
  const repository = new EvaluationMongoRepository(test.database);
  const [created, concurrentReplay] = await Promise.all([
    repository.createIfAbsent(result),
    repository.createIfAbsent(result),
  ]);
  const replay = await repository.createIfAbsent({
    ...result,
    id: uuid(),
    itemOutcomes: result.itemOutcomes.map((item) => ({
      ...item,
      outcome: "incorrect" as const,
    })),
    correctItems: 0,
  });

  expect(concurrentReplay).toEqual(created);
  expect(replay).toEqual(created);
  expect(created).toMatchObject({ revision: 1, correctItems: 1 });
  expect(
    await repository.getForLearner("another-learner", attempt.id),
  ).toBeNull();
  expect(
    await test.database
      .collection("vc_audit_records")
      .countDocuments({ resourceId: created.id }),
  ).toBe(1);

  const correctedAt = new Date(4000);
  const correction = await repository.appendCorrection(
    {
      ...created,
      id: uuid(),
      revision: 2,
      supersedesId: created.id,
      itemOutcomes: created.itemOutcomes.map((item) => ({
        ...item,
        outcome: "incorrect" as const,
      })),
      correctItems: 0,
      createdAt: correctedAt,
      releasedAt: correctedAt,
    },
    created.id,
  );
  const history = await repository.historyForLearner(
    attempt.learner,
    attempt.id,
  );

  expect(correction).toMatchObject({
    revision: 2,
    supersedesId: created.id,
    correctItems: 0,
  });
  expect(history.map(({ revision }) => revision)).toEqual([1, 2]);
  expect(history[0].correctItems).toBe(1);
  expect(
    (await repository.getForLearner(attempt.learner, attempt.id))?.id,
  ).toBe(correction.id);
  expect(
    await test.database
      .collection("vc_audit_records")
      .countDocuments({ resourceType: "assessment-result" }),
  ).toBe(2);
}, 90000);
