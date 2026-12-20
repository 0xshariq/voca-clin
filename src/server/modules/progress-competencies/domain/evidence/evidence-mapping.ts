import { z } from "zod";
import {
  activityTypeSchema,
  languageSkillSchema,
} from "@/shared/contracts/learning/activity-content";
import { progressEvidenceClassificationSchema } from "./progress-evidence";

const identifierSchema = z.string().trim().min(1).max(128);

export const evidenceMappingSchema = z
  .object({
    id: identifierSchema,
    revision: z.number().int().positive(),
    sourceModule: z.literal("learning"),
    sourceType: z.literal("activity_attempt"),
    sourceActivityId: identifierSchema,
    sourcePublishedVersionId: identifierSchema,
    sourceActivityVersion: z.number().int().positive(),
    activityType: activityTypeSchema,
    itemId: identifierSchema.nullable(),
    skill: languageSkillSchema.nullable(),
    competencyId: z.string().uuid(),
    competencyVersion: z.number().int().positive(),
    classification: progressEvidenceClassificationSchema,
    appliesToHistoricalSources: z.boolean(),
    approvalReference: z.string().trim().min(1).max(256),
    authoredAt: z.date(),
    retiredAt: z.date().nullable(),
  })
  .strict()
  .superRefine((mapping, context) => {
    if (
      mapping.classification === "performance" &&
      [
        "reading",
        "listening",
        "video",
        "extended_response",
        "speaking_practice",
      ].includes(mapping.activityType)
    ) {
      context.addIssue({
        code: "custom",
        message: "This activity type is not approved for performance evidence.",
        path: ["classification"],
      });
    }
    if (Number.isNaN(mapping.authoredAt.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Mapping timestamp must be valid.",
        path: ["authoredAt"],
      });
    }
    if (mapping.retiredAt && Number.isNaN(mapping.retiredAt.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Mapping retirement timestamp must be valid.",
        path: ["retiredAt"],
      });
    }
  });

export type EvidenceMapping = z.infer<typeof evidenceMappingSchema>;
