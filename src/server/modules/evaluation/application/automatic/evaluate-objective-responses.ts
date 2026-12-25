import type { Attempt, Version } from "@/server/modules/examinations";
import type { StoredQuestion } from "@/server/modules/question-bank";
import type { PrivateKey } from "@/shared/contracts/question-bank/authoring";
import {
  type AssessmentResult,
  assessmentResultSchema,
} from "../../domain/result/assessment-result";
import { objectiveRubricFor } from "../../domain/rubric/rubric";

function hasKeyType<T extends PrivateKey["type"]>(
  key: PrivateKey | null,
  type: T,
): key is Extract<PrivateKey, { type: T }> {
  return key?.type === type;
}

function sameSet(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((value) => right.includes(value)) &&
    right.every((value) => left.includes(value))
  );
}

function isCorrect(
  question: StoredQuestion,
  answer: readonly string[],
): boolean | null {
  const fields = question.content.fields;
  const key = question.key;

  switch (fields.type) {
    case "single_choice":
      return hasKeyType(key, "single_choice")
        ? answer.length === 1 && answer[0] === key.option
        : null;
    case "multiple_choice":
      return hasKeyType(key, "multiple_choice")
        ? sameSet(answer, key.options)
        : null;
    case "true_false":
      return hasKeyType(key, "true_false")
        ? answer.length === 1 && answer[0] === String(key.value)
        : null;
    case "fill_in_the_blank": {
      if (!hasKeyType(key, "fill_in_the_blank")) return null;
      if (answer.length !== fields.blanks.length) return false;
      const acceptedByBlank = new Map(
        key.blanks.map((blank) => [blank.id, blank.alternatives]),
      );
      return fields.blanks.every((blank, index) =>
        acceptedByBlank.get(blank.id)?.includes(answer[index] ?? ""),
      );
    }
    case "matching": {
      if (!hasKeyType(key, "matching")) return null;
      if (answer.length !== fields.left.length) return false;
      const expected = new Map(
        key.pairs.map((pair) => [pair.left, pair.right]),
      );
      return fields.left.every(
        (left, index) => expected.get(left.id) === answer[index],
      );
    }
    case "ordering":
      return hasKeyType(key, "ordering")
        ? sameSet(answer, key.sequence) &&
            answer.every((value, index) => value === key.sequence[index])
        : null;
    case "short_answer":
    case "extended_response":
      return null;
    case "spoken_response":
      return null;
  }
}

export function evaluateObjectiveResponses(input: {
  attempt: Attempt;
  examination: Version;
  now?: Date;
}): AssessmentResult | null {
  const { attempt, examination } = input;
  if (attempt.status !== "submitted" && attempt.status !== "expired") {
    throw new Error("Only submitted or expired attempts can be evaluated.");
  }
  if (
    attempt.examId !== examination.id ||
    attempt.version !== examination.version ||
    attempt.items.length !== attempt.state.answers.length
  ) {
    throw new Error("Attempt and pinned examination version do not match.");
  }
  if (attempt.settings.evaluationIntent === "self_practice") return null;

  const pinnedQuestions = new Map(
    examination.questions.map((question) => [
      `${question.id}:${question.version}`,
      question,
    ]),
  );
  const itemOutcomes = attempt.items.map((item, index) => {
    const question = pinnedQuestions.get(
      `${item.question.id}:${item.question.version}`,
    );
    if (!question) throw new Error("Attempt contains an unpinned question.");
    const outcome = isCorrect(question, attempt.state.answers[index]);
    return {
      questionId: question.id,
      questionVersion: question.version,
      outcome:
        outcome === null
          ? ("manual_pending" as const)
          : outcome
            ? ("correct" as const)
            : ("incorrect" as const),
    };
  });
  const pendingItems = itemOutcomes.filter(
    (item) => item.outcome === "manual_pending",
  ).length;
  const evaluatedItems = itemOutcomes.length - pendingItems;
  const correctItems = itemOutcomes.filter(
    (item) => item.outcome === "correct",
  ).length;
  const now = input.now ?? new Date();
  const rubric = objectiveRubricFor({
    examinationId: examination.id,
    examinationVersion: examination.version,
    questions: itemOutcomes.map((item) => ({
      id: item.questionId,
      version: item.questionVersion,
    })),
  });

  return assessmentResultSchema.parse({
    id: crypto.randomUUID(),
    learnerUserId: attempt.learner,
    attemptId: attempt.id,
    examinationId: examination.id,
    examinationVersion: examination.version,
    rubricId: rubric.id,
    rubricVersion: rubric.version,
    method: "automatic-objective",
    provenance: { kind: "system", actorId: "vocaclin-evaluation-engine" },
    status: pendingItems === 0 ? "released" : "pending",
    revision: 1,
    supersedesId: null,
    itemOutcomes,
    correctItems,
    evaluatedItems,
    pendingItems,
    createdAt: now,
    releasedAt: pendingItems === 0 ? now : null,
  });
}
