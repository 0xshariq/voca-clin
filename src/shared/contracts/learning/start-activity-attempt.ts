import { z } from "zod";

const identifierSchema = z.string().trim().min(1).max(128);

export const startActivityAttemptSchema = z
  .object({
    activityId: identifierSchema,
    publishedVersionId: identifierSchema,
    learningEnrolmentId: identifierSchema.nullable().optional(),
    organizationAssignmentId: identifierSchema.nullable().optional(),
    idempotencyKey: identifierSchema.max(256),
  })
  .strict();

export type StartActivityAttemptInput = z.infer<
  typeof startActivityAttemptSchema
>;
