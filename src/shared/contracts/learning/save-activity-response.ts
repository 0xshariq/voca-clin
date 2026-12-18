import { z } from "zod";
import { activityResponseSchema } from "./activity-response";

const identifierSchema = z.string().trim().min(1).max(128);

export const saveActivityResponseSchema = z
  .object({
    attemptId: identifierSchema,
    expectedRevision: z.number().int().nonnegative(),
    response: activityResponseSchema,
  })
  .strict();

export type SaveActivityResponseInput = z.infer<
  typeof saveActivityResponseSchema
>;
