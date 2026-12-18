import { z } from "zod";

const identifierSchema = z.string().trim().min(1).max(128);
const contextSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("personal") }).strict(),
  z
    .object({
      kind: z.literal("institutional"),
      organizationId: identifierSchema,
      assignmentId: identifierSchema.nullable(),
    })
    .strict(),
]);

export const enrolLearningResourceSchema = z
  .object({
    curriculumId: identifierSchema,
    curriculumVersion: z.number().int().positive(),
    learningGoalId: identifierSchema.nullable().optional(),
    context: contextSchema,
  })
  .strict();

export type EnrolLearningResourceInput = z.infer<
  typeof enrolLearningResourceSchema
>;
