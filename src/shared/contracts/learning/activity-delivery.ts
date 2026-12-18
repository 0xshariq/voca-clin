import { z } from "zod";
import { activityAttemptViewSchema } from "./activity-attempt-view";
import { activityContentSchema } from "./activity-content";

export const activityDeliverySchema = z
  .object({
    activity: activityContentSchema,
    attempt: activityAttemptViewSchema.nullable(),
  })
  .strict();

export type ActivityDelivery = z.infer<typeof activityDeliverySchema>;
