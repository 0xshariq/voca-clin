import { expect, it } from "vitest";
import { evaluateObjectiveResponses } from "@/server/modules/evaluation";
import type { Attempt, Version } from "@/server/modules/examinations";
import { freezeVersion, start } from "@/server/modules/examinations";
import { createVersion } from "@/server/modules/question-bank";
import type { PrivateKey } from "@/shared/contracts/question-bank/authoring";
import type { Question } from "@/shared/contracts/question-bank/question";
import { fixture, uuid } from "../../fixtures/examination";

function evaluatedAttempt(
  fields: Question["fields"],
  key: PrivateKey,
  answer: string[],
) {
  const { bank, input, exam } = fixture();
  const question = createVersion(bank, {
    content: { ...input.content, fields },
    key,
  });
  exam.draft.sections[0].groups[0].questions = [
    { id: question.id, version: question.version },
  ];
  const examination = freezeVersion(exam, [question]);
  const initial = start(
    examination,
    "learner",
    "personal:learner",
    uuid(),
    1000,
  );
  const attempt: Attempt = {
    ...initial,
    status: "submitted",
    submitted: 2000,
    state: { ...initial.state, answers: [answer] },
  };
  return { attempt, examination };
}

const itemIds = {
  a: uuid(),
  b: uuid(),
  blank: uuid(),
  leftOne: uuid(),
  leftTwo: uuid(),
  rightOne: uuid(),
  rightTwo: uuid(),
};

it.each([
  [
    "single choice",
    {
      type: "single_choice",
      options: [
        { id: itemIds.a, label: "A" },
        { id: itemIds.b, label: "B" },
      ],
    },
    { type: "single_choice", option: itemIds.a },
    [itemIds.a],
  ],
  [
    "multiple choice as an unordered set",
    {
      type: "multiple_choice",
      options: [
        { id: itemIds.a, label: "A" },
        { id: itemIds.b, label: "B" },
      ],
    },
    { type: "multiple_choice", options: [itemIds.a, itemIds.b] },
    [itemIds.b, itemIds.a],
  ],
  [
    "true false",
    { type: "true_false" },
    { type: "true_false", value: true },
    ["true"],
  ],
  [
    "literal authored blank alternative",
    {
      type: "fill_in_the_blank",
      blanks: [{ id: itemIds.blank, label: "Answer" }],
    },
    {
      type: "fill_in_the_blank",
      blanks: [{ id: itemIds.blank, alternatives: ["North", "NORTH"] }],
    },
    ["NORTH"],
  ],
  [
    "matching by pinned left identity",
    {
      type: "matching",
      left: [
        { id: itemIds.leftOne, label: "One" },
        { id: itemIds.leftTwo, label: "Two" },
      ],
      right: [
        { id: itemIds.rightOne, label: "First" },
        { id: itemIds.rightTwo, label: "Second" },
      ],
    },
    {
      type: "matching",
      pairs: [
        { left: itemIds.leftOne, right: itemIds.rightOne },
        { left: itemIds.leftTwo, right: itemIds.rightTwo },
      ],
    },
    [itemIds.rightOne, itemIds.rightTwo],
  ],
  [
    "ordering by pinned sequence",
    {
      type: "ordering",
      items: [
        { id: itemIds.a, label: "A" },
        { id: itemIds.b, label: "B" },
      ],
    },
    { type: "ordering", sequence: [itemIds.b, itemIds.a] },
    [itemIds.b, itemIds.a],
  ],
] as const)("marks %s only against the pinned answer key", (_name, fields, key, answer) => {
  const prepared = evaluatedAttempt(
    fields as Question["fields"],
    key as PrivateKey,
    [...answer],
  );
  const result = evaluateObjectiveResponses({
    ...prepared,
    now: new Date(3000),
  });
  expect(result).toMatchObject({
    status: "released",
    correctItems: 1,
    evaluatedItems: 1,
    pendingItems: 0,
    rubricVersion: `${prepared.examination.version}:pinned-objective-key-v1`,
  });
});

it("uses no normalization, partial credit, points or pass threshold", () => {
  const fields: Question["fields"] = {
    type: "fill_in_the_blank",
    blanks: [{ id: itemIds.blank, label: "Answer" }],
  };
  const prepared = evaluatedAttempt(
    fields,
    {
      type: "fill_in_the_blank",
      blanks: [{ id: itemIds.blank, alternatives: ["Ward A"] }],
    },
    [" ward a "],
  );
  const result = evaluateObjectiveResponses(prepared);
  expect(result).toMatchObject({
    status: "released",
    correctItems: 0,
    evaluatedItems: 1,
  });
  expect(result).not.toHaveProperty("percentage");
  expect(result).not.toHaveProperty("passThreshold");
});

it("keeps missing keys and subjective work pending without releasing a score", () => {
  const fields: Question["fields"] = { type: "short_answer" };
  const prepared = evaluatedAttempt(
    fields,
    { type: "short_answer", reference: "An example only" },
    ["my response"],
  );
  const result = evaluateObjectiveResponses(prepared);
  expect(result).toMatchObject({
    status: "pending",
    releasedAt: null,
    pendingItems: 1,
    itemOutcomes: [{ outcome: "manual_pending" }],
  });
  const missingKey: Version = {
    ...prepared.examination,
    questions: prepared.examination.questions.map((question) => ({
      ...question,
      key: null,
    })),
  };
  expect(
    evaluateObjectiveResponses({ ...prepared, examination: missingKey }),
  ).toMatchObject({ status: "pending", releasedAt: null, pendingItems: 1 });
});

it("does not evaluate self-practice or an attempt against another pinned version", () => {
  const prepared = evaluatedAttempt(
    { type: "true_false" },
    { type: "true_false", value: true },
    ["true"],
  );
  expect(
    evaluateObjectiveResponses({
      ...prepared,
      attempt: {
        ...prepared.attempt,
        settings: {
          ...prepared.attempt.settings,
          evaluationIntent: "self_practice",
        },
      },
    }),
  ).toBeNull();
  expect(() =>
    evaluateObjectiveResponses({
      ...prepared,
      examination: { ...prepared.examination, version: uuid() },
    }),
  ).toThrow(/do not match/);
});
