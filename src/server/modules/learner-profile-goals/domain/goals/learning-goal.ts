import { z } from "zod";

const goalIdSchema = z.string().uuid();
const ownerIdSchema = z.string().trim().min(1).max(128);
const goalTitleSchema = z.string().trim().min(1).max(160);
const descriptionSchema = z.string().trim().max(2_000).nullable();

export const learningGoalStatusSchema = z.enum([
  "active",
  "paused",
  "completed",
  "archived",
]);

export const learningGoalSchema = z
  .object({
    id: goalIdSchema,
    learnerUserId: ownerIdSchema,
    kind: z.literal("generic"),
    title: goalTitleSchema,
    description: descriptionSchema,
    targetDate: z.date().nullable(),
    status: learningGoalStatusSchema,
    revision: z.number().int().nonnegative(),
    createdAt: z.date(),
    updatedAt: z.date(),
  })
  .strict()
  .superRefine((goal, context) => {
    if (Number.isNaN(goal.createdAt.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Goal creation time must be valid.",
        path: ["createdAt"],
      });
    }
    if (Number.isNaN(goal.updatedAt.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Goal update time must be valid.",
        path: ["updatedAt"],
      });
    }
    if (goal.targetDate && Number.isNaN(goal.targetDate.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Goal target date must be valid.",
        path: ["targetDate"],
      });
    }
  });

export type LearningGoal = z.infer<typeof learningGoalSchema>;
export type LearningGoalStatus = z.infer<typeof learningGoalStatusSchema>;

export class LearningGoalInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LearningGoalInvariantError";
  }
}

export class LearningGoalConflictError extends Error {
  constructor(message = "The learning goal has changed. Reload and retry.") {
    super(message);
    this.name = "LearningGoalConflictError";
  }
}

export function createLearningGoal(
  input: Readonly<{
    id: string;
    learnerUserId: string;
    title: string;
    description?: string | null;
    targetDate?: Date | null;
    at: Date;
  }>,
): LearningGoal {
  const at = validDate(input.at);
  return learningGoalSchema.parse({
    id: input.id,
    learnerUserId: input.learnerUserId,
    kind: "generic",
    title: input.title,
    description: normalizeDescription(input.description),
    targetDate: input.targetDate ?? null,
    status: "active",
    revision: 0,
    createdAt: at,
    updatedAt: at,
  });
}

export function updateLearningGoal(
  goal: LearningGoal,
  input: Readonly<{
    title: string;
    description?: string | null;
    targetDate?: Date | null;
    expectedRevision: number;
    at: Date;
  }>,
): LearningGoal {
  assertEditable(goal, input.expectedRevision);
  return learningGoalSchema.parse({
    ...goal,
    title: input.title,
    description: normalizeDescription(input.description),
    targetDate: input.targetDate ?? null,
    revision: goal.revision + 1,
    updatedAt: validDate(input.at),
  });
}

export function pauseLearningGoal(
  goal: LearningGoal,
  expectedRevision: number,
  at: Date,
): LearningGoal {
  assertEditable(goal, expectedRevision);
  if (goal.status !== "active") {
    throw new LearningGoalConflictError("Only active goals can be paused.");
  }
  return withStatus(goal, "paused", at);
}

export function resumeLearningGoal(
  goal: LearningGoal,
  expectedRevision: number,
  at: Date,
): LearningGoal {
  assertEditable(goal, expectedRevision);
  if (goal.status !== "paused") {
    throw new LearningGoalConflictError("Only paused goals can be resumed.");
  }
  return withStatus(goal, "active", at);
}

export function archiveLearningGoal(
  goal: LearningGoal,
  expectedRevision: number,
  at: Date,
): LearningGoal {
  assertEditable(goal, expectedRevision);
  if (goal.status === "archived") {
    throw new LearningGoalConflictError("The goal is already archived.");
  }
  return withStatus(goal, "archived", at);
}

function assertEditable(goal: LearningGoal, expectedRevision: number): void {
  if (goal.revision !== expectedRevision) {
    throw new LearningGoalConflictError();
  }
  if (goal.status === "archived" || goal.status === "completed") {
    throw new LearningGoalConflictError(
      "Archived or completed goals cannot be changed.",
    );
  }
}

function withStatus(
  goal: LearningGoal,
  status: "active" | "paused" | "archived",
  at: Date,
): LearningGoal {
  return learningGoalSchema.parse({
    ...goal,
    status,
    revision: goal.revision + 1,
    updatedAt: validDate(at),
  });
}

function normalizeDescription(value?: string | null): string | null {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

function validDate(date: Date): Date {
  if (Number.isNaN(date.getTime())) {
    throw new LearningGoalInvariantError("Goal timestamp must be valid.");
  }
  return date;
}
