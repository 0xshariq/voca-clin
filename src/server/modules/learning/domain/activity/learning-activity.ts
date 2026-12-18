import {
  type ActivityContent,
  type ActivityEvaluation,
  activityContentSchema,
  activityEvaluationSchema,
} from "./activity-content";

export class LearningActivityInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LearningActivityInvariantError";
  }
}

export class LearningActivityVersionConflictError extends Error {
  constructor() {
    super(
      "A learning activity version mapping is immutable and already exists.",
    );
    this.name = "LearningActivityVersionConflictError";
  }
}

export type LearningActivity = Readonly<{
  content: ActivityContent;
  evaluation: ActivityEvaluation | null;
}>;

const activitiesRequiringAnswerKey = new Set([
  "single_choice",
  "multiple_choice",
  "true_false",
  "fill_in_the_blank",
  "matching",
  "ordering",
]);

const activitiesWithoutEvaluation = new Set(["reading", "listening", "video"]);

export function createLearningActivity(input: {
  content: unknown;
  evaluation?: unknown;
}): LearningActivity {
  const content = activityContentSchema.parse(input.content);
  const evaluation =
    input.evaluation === undefined
      ? null
      : activityEvaluationSchema.parse(input.evaluation);

  if (activitiesRequiringAnswerKey.has(content.type) && !evaluation) {
    throw new LearningActivityInvariantError(
      `${content.type} activities require protected evaluation data.`,
    );
  }

  if (activitiesWithoutEvaluation.has(content.type) && evaluation) {
    throw new LearningActivityInvariantError(
      `${content.type} activities do not support evaluation data.`,
    );
  }

  if (
    evaluation &&
    (evaluation.activityId !== content.id ||
      evaluation.activityVersion !== content.version ||
      evaluation.type !== content.type)
  ) {
    throw new LearningActivityInvariantError(
      "Activity evaluation must match the exact activity ID, version, and type.",
    );
  }

  validateAnswerKeyReferences(content, evaluation);
  return Object.freeze({ content, evaluation });
}

export function getLearnerActivityContent(
  activity: LearningActivity,
): ActivityContent {
  return activity.content;
}

function validateAnswerKeyReferences(
  content: ActivityContent,
  evaluation: ActivityEvaluation | null,
): void {
  if (!evaluation) return;

  if (evaluation.type === "single_choice") {
    if (content.type !== evaluation.type) {
      throw new LearningActivityInvariantError(
        "Activity evaluation type must match the activity payload.",
      );
    }
    const optionIds = new Set(content.payload.options.map(({ id }) => id));
    if (!optionIds.has(evaluation.answerKey.correctOptionId)) {
      throw new LearningActivityInvariantError(
        "The correct option must exist in the learner-facing options.",
      );
    }
  }

  if (evaluation.type === "multiple_choice") {
    if (content.type !== evaluation.type) {
      throw new LearningActivityInvariantError(
        "Activity evaluation type must match the activity payload.",
      );
    }
    const optionIds = new Set(content.payload.options.map(({ id }) => id));
    if (
      new Set(evaluation.answerKey.correctOptionIds).size !==
        evaluation.answerKey.correctOptionIds.length ||
      evaluation.answerKey.correctOptionIds.some((id) => !optionIds.has(id))
    ) {
      throw new LearningActivityInvariantError(
        "Correct option IDs must be unique and exist in the learner-facing options.",
      );
    }
  }

  if (evaluation.type === "fill_in_the_blank") {
    if (content.type !== evaluation.type) {
      throw new LearningActivityInvariantError(
        "Activity evaluation type must match the activity payload.",
      );
    }
    const blankIds = content.payload.prompt
      .filter((segment) => segment.type === "blank")
      .map((segment) => segment.id);
    const answerIds = evaluation.answerKey.blanks.map(({ blankId }) => blankId);
    if (
      new Set(answerIds).size !== answerIds.length ||
      blankIds.length !== answerIds.length ||
      blankIds.some((id) => !answerIds.includes(id))
    ) {
      throw new LearningActivityInvariantError(
        "Each fill-in-the-blank prompt must have exactly one matching answer key.",
      );
    }
  }

  if (evaluation.type === "matching") {
    if (content.type !== evaluation.type) {
      throw new LearningActivityInvariantError(
        "Activity evaluation type must match the activity payload.",
      );
    }
    const leftIds = new Set(content.payload.leftItems.map(({ id }) => id));
    const rightIds = new Set(content.payload.rightItems.map(({ id }) => id));
    const pairs = evaluation.answerKey.pairs;
    if (
      pairs.length !== leftIds.size ||
      new Set(pairs.map(({ leftId }) => leftId)).size !== pairs.length ||
      new Set(pairs.map(({ rightId }) => rightId)).size !== pairs.length ||
      pairs.some(
        ({ leftId, rightId }) => !leftIds.has(leftId) || !rightIds.has(rightId),
      )
    ) {
      throw new LearningActivityInvariantError(
        "Matching answer keys must pair each left item with a unique right item.",
      );
    }
  }

  if (evaluation.type === "ordering") {
    if (content.type !== evaluation.type) {
      throw new LearningActivityInvariantError(
        "Activity evaluation type must match the activity payload.",
      );
    }
    const itemIds = new Set(content.payload.items.map(({ id }) => id));
    const orderedIds = evaluation.answerKey.orderedItemIds;
    if (
      itemIds.size !== orderedIds.length ||
      new Set(orderedIds).size !== orderedIds.length ||
      orderedIds.some((id) => !itemIds.has(id))
    ) {
      throw new LearningActivityInvariantError(
        "Ordering answer keys must contain each learner-facing item exactly once.",
      );
    }
  }
}
