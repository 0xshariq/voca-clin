import { randomUUID } from "node:crypto";
import {
  type EvidenceMapping,
  evidenceMappingSchema,
} from "../../domain/evidence/evidence-mapping";
import type { CompetencyRepository } from "../../ports/competency-repository";
import type { EvidenceMappingRepository } from "../../ports/evidence-mapping-repository";

export async function createEvidenceMapping(
  input: Omit<EvidenceMapping, "id" | "revision"> & {
    id?: string;
    revision?: number;
  },
  dependencies: Readonly<{
    competencies: CompetencyRepository;
    mappings: EvidenceMappingRepository;
    createId?: () => string;
  }>,
): Promise<EvidenceMapping> {
  const competency = await dependencies.competencies.findVersion({
    competencyId: input.competencyId,
    version: input.competencyVersion,
  });
  if (!competency || competency.lifecycle !== "active") {
    throw new Error("The mapped competency version is unavailable.");
  }
  if (
    input.skill &&
    (!competency.skills.includes(input.skill) ||
      competency.domain === "medical_knowledge")
  ) {
    throw new Error(
      "The mapped language skill is not supported by this competency.",
    );
  }
  const mapping = evidenceMappingSchema.parse({
    ...input,
    id: input.id ?? dependencies.createId?.() ?? randomUUID(),
    revision: input.revision ?? 1,
  });
  await dependencies.mappings.create(mapping);
  return mapping;
}
