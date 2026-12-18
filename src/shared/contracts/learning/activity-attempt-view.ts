import { z } from "zod";
import { activityResponseSchema } from "./activity-response";

export const activityAttemptViewSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    status: z.enum(["in_progress", "completed"]),
    response: activityResponseSchema.nullable(),
    revision: z.number().int().nonnegative(),
    startedAt: z.date(),
    updatedAt: z.date(),
    completedAt: z.date().nullable(),
  })
  .strict();

export type ActivityAttemptView = z.infer<typeof activityAttemptViewSchema>;
