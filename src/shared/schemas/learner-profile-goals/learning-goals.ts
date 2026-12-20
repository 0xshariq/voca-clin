import { z } from "zod";

const goalId = z.string().uuid();
const goalFields = {
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2_000),
  targetDate: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      if (!value) return true;
      const date = new Date(`${value}T00:00:00.000Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }),
};

export const learningGoalFieldsSchema = z.object(goalFields);
export const createLearningGoalSchema = learningGoalFieldsSchema;
export const updateLearningGoalSchema = learningGoalFieldsSchema.extend({
  goalId,
  expectedRevision: z.coerce.number().int().nonnegative(),
});
export const changeLearningGoalStatusSchema = z.object({
  goalId,
  expectedRevision: z.coerce.number().int().nonnegative(),
  action: z.enum(["pause", "resume", "archive"]),
});
export const goalAssociationSchema = z.object({
  goalId,
  recordType: z.enum(["enrolment", "progress_evidence"]),
  recordId: z.string().trim().min(1).max(128),
});
export const removeGoalAssociationSchema = z.object({
  goalId,
  associationId: z.string().uuid(),
});

export function parseLearningGoalDate(value: string): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}
