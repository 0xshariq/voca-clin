import { randomUUID } from "node:crypto";
import {
  type CompetencyDefinition,
  createCompetencyDefinition,
} from "../../domain/competency/competency";
import type { CompetencyRepository } from "../../ports/competency-repository";

export async function createCompetency(
  input: Omit<CompetencyDefinition, "id" | "version" | "createdAt"> & {
    id?: string;
  },
  dependencies: Readonly<{
    competencies: CompetencyRepository;
    createId?: () => string;
    now?: () => Date;
  }>,
): Promise<CompetencyDefinition> {
  const definition = createCompetencyDefinition({
    ...input,
    id: input.id ?? dependencies.createId?.() ?? randomUUID(),
    version: 1,
    createdAt: dependencies.now?.() ?? new Date(),
  });
  if (!(await dependencies.competencies.createFirstVersion(definition))) {
    throw new Error(
      "Check for a duplicate competency identifier or code, or a missing parent competency version.",
    );
  }
  return definition;
}
