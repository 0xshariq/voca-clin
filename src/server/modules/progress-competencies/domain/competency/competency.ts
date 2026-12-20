import { z } from "zod";
import {
  languageSkillSchema,
  languageSkills,
} from "@/shared/contracts/learning/activity-content";

const competencyIdentifierSchema = z.string().uuid();
const shortTextSchema = z.string().trim().min(1).max(160);
const descriptionSchema = z.string().trim().max(5_000);
const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/u);

export const competencyDomainSchema = z.enum([
  "language_communication",
  "medical_knowledge",
  "other",
]);
export const competencyLifecycleSchema = z.enum(["active", "retired"]);

export const competencyDefinitionSchema = z
  .object({
    id: competencyIdentifierSchema,
    version: z.number().int().positive(),
    code: identifierSchema,
    name: shortTextSchema,
    description: descriptionSchema,
    learningOutcomes: z.array(shortTextSchema).max(100),
    parentCompetencyId: competencyIdentifierSchema.nullable(),
    parentCompetencyVersion: z.number().int().positive().nullable(),
    skills: z.array(languageSkillSchema).max(languageSkills.length),
    category: identifierSchema,
    domain: competencyDomainSchema,
    lifecycle: competencyLifecycleSchema,
    approvalReference: z.string().trim().min(1).max(256),
    createdAt: z.date(),
  })
  .strict()
  .superRefine((definition, context) => {
    if (definition.parentCompetencyId === definition.id) {
      context.addIssue({
        code: "custom",
        message: "A competency cannot be its own parent.",
        path: ["parentCompetencyId"],
      });
    }
    if (
      (definition.parentCompetencyId === null) !==
      (definition.parentCompetencyVersion === null)
    ) {
      context.addIssue({
        code: "custom",
        message:
          "A parent competency identity and version must be provided together.",
        path: ["parentCompetencyVersion"],
      });
    }
    if (
      new Set(definition.learningOutcomes).size !==
      definition.learningOutcomes.length
    ) {
      context.addIssue({
        code: "custom",
        message: "Learning outcomes must be unique.",
        path: ["learningOutcomes"],
      });
    }
    if (new Set(definition.skills).size !== definition.skills.length) {
      context.addIssue({
        code: "custom",
        message: "Competency skills must be unique.",
        path: ["skills"],
      });
    }
    if (Number.isNaN(definition.createdAt.getTime())) {
      context.addIssue({
        code: "custom",
        message: "Competency creation time must be valid.",
        path: ["createdAt"],
      });
    }
    if (
      definition.domain === "medical_knowledge" &&
      definition.skills.length > 0
    ) {
      context.addIssue({
        code: "custom",
        message:
          "Medical-knowledge competencies cannot be classified as language skills.",
        path: ["skills"],
      });
    }
  });

export type CompetencyDefinition = z.infer<typeof competencyDefinitionSchema>;
export type CompetencyDomain = z.infer<typeof competencyDomainSchema>;
export type CompetencyLifecycle = z.infer<typeof competencyLifecycleSchema>;

export class CompetencyInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompetencyInvariantError";
  }
}

export function createCompetencyDefinition(input: CompetencyDefinition) {
  return competencyDefinitionSchema.parse(input);
}

export function createNextCompetencyDefinition(
  current: CompetencyDefinition,
  input: Omit<CompetencyDefinition, "id" | "version" | "createdAt"> & {
    expectedVersion: number;
    at: Date;
  },
): CompetencyDefinition {
  if (current.version !== input.expectedVersion) {
    throw new CompetencyInvariantError(
      "The competency definition has changed. Reload and retry.",
    );
  }
  if (current.lifecycle === "retired") {
    throw new CompetencyInvariantError(
      "A retired competency cannot receive a new definition.",
    );
  }
  if (current.code !== input.code || current.domain !== input.domain) {
    throw new CompetencyInvariantError(
      "A competency code or domain cannot be changed across versions.",
    );
  }
  return competencyDefinitionSchema.parse({
    id: current.id,
    version: current.version + 1,
    code: input.code,
    name: input.name,
    description: input.description,
    learningOutcomes: input.learningOutcomes,
    parentCompetencyId: input.parentCompetencyId,
    parentCompetencyVersion: input.parentCompetencyVersion,
    skills: input.skills,
    category: input.category,
    domain: input.domain,
    lifecycle: input.lifecycle,
    approvalReference: input.approvalReference,
    createdAt: input.at,
  });
}

export function retireCompetencyDefinition(
  current: CompetencyDefinition,
  expectedVersion: number,
  at: Date,
): CompetencyDefinition {
  if (current.version !== expectedVersion) {
    throw new CompetencyInvariantError(
      "The competency definition has changed. Reload and retry.",
    );
  }
  if (current.lifecycle === "retired") return current;
  return competencyDefinitionSchema.parse({
    ...current,
    version: current.version + 1,
    lifecycle: "retired",
    createdAt: at,
  });
}
