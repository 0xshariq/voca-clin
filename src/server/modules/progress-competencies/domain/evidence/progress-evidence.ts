import { z } from "zod";
import {
  activityTypeSchema,
  languageSkillSchema,
} from "@/shared/contracts/learning/activity-content";

const identifierSchema = z.string().trim().min(1).max(128);

export const progressEvidenceClassificationSchema = z.enum([
  "participation",
  "performance",
]);

export const progressEvidenceSchema = z
  .object({
    id: z.string().uuid(),
    learnerUserId: identifierSchema,
    sourceModule: z.literal("learning"),
    sourceType: z.literal("activity_attempt"),
    sourceAttemptId: identifierSchema,
    sourceActivityId: identifierSchema,
    sourceActivityVersion: z.number().int().positive(),
    sourcePublishedVersionId: identifierSchema,
    activityType: activityTypeSchema,
    enrollmentId: identifierSchema.nullable(),
    assignmentId: identifierSchema.nullable(),
    competencyId: z.string().uuid(),
    competencyVersion: z.number().int().positive(),
    mappingId: identifierSchema,
    mappingRevision: z.number().int().positive(),
    skill: languageSkillSchema.nullable(),
    itemId: identifierSchema.nullable(),
    classification: progressEvidenceClassificationSchema,
    outcome: z.enum(["correct", "incorrect"]).nullable(),
    occurredAt: z.date(),
    recordedAt: z.date(),
  })
  .strict()
  .superRefine((evidence, context) => {
    if (
      evidence.classification === "participation" &&
      evidence.outcome !== null
    ) {
      context.addIssue({
        code: "custom",
        message: "Participation evidence cannot contain a performance outcome.",
        path: ["outcome"],
      });
    }
    if (
      evidence.classification === "performance" &&
      evidence.outcome === null
    ) {
      context.addIssue({
        code: "custom",
        message: "Performance evidence requires a server-verified outcome.",
        path: ["outcome"],
      });
    }
    if (
      Number.isNaN(evidence.occurredAt.getTime()) ||
      Number.isNaN(evidence.recordedAt.getTime())
    ) {
      context.addIssue({
        code: "custom",
        message: "Evidence timestamps must be valid.",
        path: ["occurredAt"],
      });
    }
  });

export type ProgressEvidence = z.infer<typeof progressEvidenceSchema>;
export type ProgressEvidenceClassification = z.infer<
  typeof progressEvidenceClassificationSchema
>;
