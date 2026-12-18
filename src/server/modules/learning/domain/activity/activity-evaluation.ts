import type {
  ActivityContent,
  ActivityEvaluation,
  ActivityType,
} from "./activity-content";
import type { ActivityResponse } from "./activity-response";
import type { LearningActivity } from "./learning-activity";

export type ActivityPartFeedback = Readonly<{
  partId: string;
  correct: boolean;
}>;

export type ActivityFeedback = Readonly<{
  activityId: string;
  activityVersion: number;
  activityType: ActivityType;
  parts: readonly ActivityPartFeedback[];
  explanation: string | null;
}>;

export function evaluateActivityResponse(
  activity: LearningActivity,
  response: ActivityResponse,
): ActivityFeedback | null {
  const { content, evaluation } = activity;
  if (response.type !== content.type) {
    throw new Error("Activity response type must match the activity content.");
  }
  if (!evaluation) return null;
  if (evaluation.type !== content.type) {
    throw new Error(
      "Activity evaluation type must match the activity content.",
    );
  }

  const parts = evaluateParts(content, evaluation, response);
  if (!parts) return null;

  return Object.freeze({
    activityId: content.id,
    activityVersion: content.version,
    activityType: content.type,
    parts: Object.freeze(parts),
    explanation: getExplanation(evaluation),
  });
}

function evaluateParts(
  content: ActivityContent,
  evaluation: ActivityEvaluation,
  response: ActivityResponse,
): readonly ActivityPartFeedback[] | null {
  switch (content.type) {
    case "single_choice":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Single-choice evaluation data is invalid.");
      }
      return [
        {
          partId: "answer",
          correct:
            response.selectedOptionId === evaluation.answerKey.correctOptionId,
        },
      ];
    case "multiple_choice":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Multiple-choice evaluation data is invalid.");
      }
      return content.payload.options.map(({ id }) => ({
        partId: id,
        correct:
          response.selectedOptionIds.includes(id) ===
          evaluation.answerKey.correctOptionIds.includes(id),
      }));
    case "true_false":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("True/false evaluation data is invalid.");
      }
      return [
        {
          partId: "answer",
          correct: response.answer === evaluation.answerKey.expectedAnswer,
        },
      ];
    case "fill_in_the_blank":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Fill-in-the-blank evaluation data is invalid.");
      }
      return response.answers.map(({ blankId, response: answer }) => {
        const answerKey = evaluation.answerKey.blanks.find(
          (blank) => blank.blankId === blankId,
        );
        if (!answerKey) {
          throw new Error("Fill-in-the-blank response has an unknown blank.");
        }
        return {
          partId: blankId,
          correct: answerKey.acceptedAnswers.some(
            (acceptedAnswer) =>
              normalizeAnswer(answer) === normalizeAnswer(acceptedAnswer),
          ),
        };
      });
    case "matching":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Matching evaluation data is invalid.");
      }
      return response.pairs.map(({ leftId, rightId }) => ({
        partId: leftId,
        correct: evaluation.answerKey.pairs.some(
          (pair) => pair.leftId === leftId && pair.rightId === rightId,
        ),
      }));
    case "ordering":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Ordering evaluation data is invalid.");
      }
      return response.orderedItemIds.map((itemId, index) => ({
        partId: itemId,
        correct: evaluation.answerKey.orderedItemIds[index] === itemId,
      }));
    case "short_answer":
      if (evaluation.type !== content.type || response.type !== content.type) {
        throw new Error("Short-answer evaluation data is invalid.");
      }
      if (!evaluation.answerKey.acceptedAnswers?.length) return null;
      return [
        {
          partId: "answer",
          correct: evaluation.answerKey.acceptedAnswers.some(
            (acceptedAnswer) =>
              normalizeAnswer(response.text) ===
              normalizeAnswer(acceptedAnswer),
          ),
        },
      ];
    case "reading":
    case "listening":
    case "video":
    case "extended_response":
    case "speaking_practice":
      return null;
  }
}

function getExplanation(evaluation: ActivityEvaluation): string | null {
  if (
    evaluation.type === "single_choice" ||
    evaluation.type === "multiple_choice" ||
    evaluation.type === "true_false" ||
    evaluation.type === "fill_in_the_blank" ||
    evaluation.type === "matching" ||
    evaluation.type === "ordering" ||
    evaluation.type === "short_answer"
  ) {
    return evaluation.answerKey.explanation ?? null;
  }
  return null;
}

function normalizeAnswer(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/gu, " ")
    .toLowerCase()
    .normalize("NFC");
}
