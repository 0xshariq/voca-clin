import { z } from "zod";

const identifierSchema = z.string().trim().min(1).max(128);

export const completeActivityAttemptSchema = z
  .object({
    attemptId: identifierSchema,
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();

export type CompleteActivityAttemptInput = z.infer<
  typeof completeActivityAttemptSchema
>;
