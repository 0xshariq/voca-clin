import { z } from "zod";
import { languageSkillSchema } from "@/shared/contracts/learning/activity-content";

export const competencyStateSchema = z.enum([
  "not_assessed",
  "developing",
  "demonstrated",
  "needs_reassessment",
]);

export type CompetencyState = z.infer<typeof competencyStateSchema>;

export const competencyProgressSchema = z
  .object({
    learnerUserId: z.string().trim().min(1).max(128),
    competencyId: z.string().uuid(),
    competencyVersion: z.number().int().positive(),
    state: competencyStateSchema,
    evidenceCount: z.number().int().nonnegative(),
    latestEvidenceAt: z.date().nullable(),
    interpretation: z.enum(["available", "pending"]).optional(),
  })
  .strict();

export type CompetencyProgress = z.infer<typeof competencyProgressSchema>;

export const proficiencyInterpretationSchema = z.enum([
  "not_assessed",
  "pending",
  "available",
]);

export const skillProficiencySchema = z
  .object({
    skill: languageSkillSchema,
    interpretation: proficiencyInterpretationSchema,
    ruleVersion: z.string().trim().min(1).max(128).nullable(),
    supportingEvidenceIds: z.array(z.string().uuid()).max(500),
    calculatedAt: z.date().nullable(),
  })
  .strict();

export type SkillProficiency = z.infer<typeof skillProficiencySchema>;
