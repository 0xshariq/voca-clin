import {
  type CompetencyDefinition,
  createNextCompetencyDefinition,
} from "../../domain/competency/competency";
import type { CompetencyRepository } from "../../ports/competency-repository";

export async function appendCompetencyVersion(
  input: Omit<CompetencyDefinition, "id" | "version" | "createdAt"> & {
    competencyId: string;
    expectedVersion: number;
  },
  dependencies: Readonly<{
    competencies: CompetencyRepository;
    now?: () => Date;
  }>,
): Promise<CompetencyDefinition> {
  const current = await dependencies.competencies.findCurrent(
    input.competencyId,
  );
  if (!current) throw new Error("The competency was not found.");
  const definition = createNextCompetencyDefinition(current, {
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
    expectedVersion: input.expectedVersion,
    at: dependencies.now?.() ?? new Date(),
  });
  if (
    !(await dependencies.competencies.appendVersion({
      definition,
      expectedCurrentVersion: input.expectedVersion,
    }))
  ) {
    throw new Error(
      "The competency definition or parent reference has changed. Reload and retry.",
    );
  }
  return definition;
}
