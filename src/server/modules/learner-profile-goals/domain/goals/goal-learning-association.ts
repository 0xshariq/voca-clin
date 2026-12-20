import { z } from "zod";

export const goalLearningAssociationSchema = z
  .object({
    id: z.string().uuid(),
    learnerUserId: z.string().trim().min(1).max(128),
    goalId: z.string().uuid(),
    resourceType: z.enum(["enrolment", "progress_evidence"]),
    resourceId: z.string().trim().min(1).max(128),
    createdAt: z.date(),
    revokedAt: z.date().nullable(),
  })
  .strict();

export type GoalLearningAssociation = z.infer<
  typeof goalLearningAssociationSchema
>;
