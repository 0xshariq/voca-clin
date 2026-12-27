import { z } from "zod";

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.");

export const createAssignmentSchema = z
  .object({
    organizationId: z.string().trim().min(1).max(80),
    title: z.string().trim().max(160).default(""),
    description: z.string().trim().max(2000).default(""),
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
    availableFromDate: dateOnly.nullable().default(null),
    dueAtDate: dateOnly.nullable().default(null),
    attemptLimit: z.int().min(1).max(50).nullable().default(null),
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
    if (input.module === "curriculum" && !/^\d+$/.test(input.versionId)) {
      context.addIssue({
        code: "custom",
        path: ["versionId"],
        message: "Curriculum versions are whole numbers.",
      });
    }
    if (input.module === "curriculum" && input.attemptLimit !== null) {
      context.addIssue({
        code: "custom",
        path: ["attemptLimit"],
        message: "Attempt limits apply to examination assignments only.",
      });
    }
  });
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export const publishedAssignmentEditSchema = z.object({
  organizationId: z.string().trim().min(1).max(80),
  assignmentId: z.string().trim().min(1).max(120),
  expectedRevision: z.int().nonnegative(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).default(""),
  cohortIds: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  availableFromDate: dateOnly.nullable().default(null),
  dueAtDate: dateOnly.nullable().default(null),
  attemptLimit: z.int().min(1).max(50).nullable().default(null),
});
export type PublishedAssignmentEditInput = z.infer<
  typeof publishedAssignmentEditSchema
>;
