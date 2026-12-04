import { z } from "zod";

export const createAssignmentSchema = z
  .object({
    organizationId: z.string().trim().min(1).max(80),
    module: z.enum(["curriculum", "examinations"]),
    resourceId: z.string().trim().min(1).max(120),
    versionId: z.string().trim().min(1).max(120),
    owner: z.enum(["platform", "organization"]),
    ownerId: z.string().trim().max(80).optional().or(z.literal("")),
    cohortIds: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
    learnerUserIds: z
      .array(z.string().trim().min(1).max(120))
      .max(500)
      .default([]),
  })
  .superRefine((input, context) => {
    if (
      new Set(input.cohortIds).size === 0 &&
      new Set(input.learnerUserIds).size === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["cohortIds"],
        message: "Choose at least one cohort or individual learner.",
      });
    }
    if (
      input.owner === "organization" &&
      input.ownerId !== input.organizationId
    ) {
      context.addIssue({
        code: "custom",
        path: ["ownerId"],
        message:
          "Organization-owned resources must belong to this organization.",
      });
    }
    if (input.owner === "platform" && input.ownerId) {
      context.addIssue({
        code: "custom",
        path: ["ownerId"],
        message:
          "Platform-owned resources cannot specify an organization owner.",
      });
    }
  });
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
