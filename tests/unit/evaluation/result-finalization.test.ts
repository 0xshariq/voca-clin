import { expect, it } from "vitest";
import {
  assessmentResultSchema,
  evaluateObjectiveResponses,
} from "@/server/modules/evaluation";
import { fixture, uuid } from "../../fixtures/examination";

it("releases only complete deterministic objective work with system provenance", () => {
  const { attempt, version } = fixture();
  const result = evaluateObjectiveResponses({
    attempt: {
      ...attempt,
      status: "submitted",
      submitted: 2000,
      state: { ...attempt.state, answers: [["true"]] },
    },
    examination: version,
    now: new Date(3000),
  });
  expect(result).toMatchObject({
    status: "released",
    method: "automatic-objective",
    provenance: { kind: "system", actorId: "vocaclin-evaluation-engine" },
    revision: 1,
    supersedesId: null,
    correctItems: 1,
    evaluatedItems: 1,
    pendingItems: 0,
    releasedAt: new Date(3000),
  });
});

it("rejects inconsistent release timestamps and result totals", () => {
  const { attempt, version } = fixture();
  const result = evaluateObjectiveResponses({
    attempt: {
      ...attempt,
      status: "submitted",
      submitted: 2000,
      state: { ...attempt.state, answers: [["true"]] },
    },
    examination: version,
  });
  expect(result).not.toBeNull();
  expect(() =>
    assessmentResultSchema.parse({
      ...result,
      releasedAt: null,
    }),
  ).toThrow(/released result/);
  expect(() =>
    assessmentResultSchema.parse({
      ...result,
      evaluatedItems: 0,
    }),
  ).toThrow(/totals/);
  expect(() =>
    assessmentResultSchema.parse({
      ...result,
      correctItems: 0,
    }),
  ).toThrow(/totals/);
  expect(() =>
    assessmentResultSchema.parse({
      ...result,
      status: "pending",
      releasedAt: null,
      itemOutcomes: result?.itemOutcomes.map((item) => ({
        ...item,
        outcome: "manual_pending",
      })),
      correctItems: 0,
      evaluatedItems: 0,
      pendingItems: 1,
    }),
  ).not.toThrow();
  expect(() =>
    assessmentResultSchema.parse({
      ...result,
      status: "pending",
      releasedAt: null,
      itemOutcomes: result?.itemOutcomes.map((item) => ({
        ...item,
        outcome: "manual_pending",
      })),
      correctItems: 0,
      evaluatedItems: 1,
      pendingItems: 0,
    }),
  ).toThrow(/totals/);
});

it("models a later correction as a new result revision with a predecessor", () => {
  const { attempt, version } = fixture();
  const released = evaluateObjectiveResponses({
    attempt: {
      ...attempt,
      status: "submitted",
      submitted: 2000,
      state: { ...attempt.state, answers: [["true"]] },
    },
    examination: version,
  });
  expect(released).not.toBeNull();
  const corrected = assessmentResultSchema.parse({
    ...released,
    id: uuid(),
    revision: 2,
    supersedesId: released?.id,
    itemOutcomes: released?.itemOutcomes.map((item) => ({
      ...item,
      outcome: "incorrect" as const,
    })),
    correctItems: 0,
    createdAt: new Date(4000),
    releasedAt: new Date(4000),
  });
  expect(corrected).toMatchObject({
    revision: 2,
    supersedesId: released?.id,
    correctItems: 0,
  });
});
