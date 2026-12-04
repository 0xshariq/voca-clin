import { z } from "zod";

export const entitlementDecisionSchema = z.object({
  userId: z.string().trim().min(1),
  capability: z.string().trim().min(1),
  at: z.date(),
});
export type EntitlementDecisionInput = z.infer<
  typeof entitlementDecisionSchema
>;
