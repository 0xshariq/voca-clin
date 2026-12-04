import { z } from "zod";

export const createCohortSchema = z.object({
  organizationId: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
});
export type CreateCohortInput = z.infer<typeof createCohortSchema>;
