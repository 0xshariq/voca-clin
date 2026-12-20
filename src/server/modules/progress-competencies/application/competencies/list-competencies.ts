import type { CompetencyDefinition } from "../../domain/competency/competency";
import type { CompetencyRepository } from "../../ports/competency-repository";

export function listCompetencies(
  input: Readonly<{ afterId?: string; limit?: number }>,
  dependencies: Readonly<{ competencies: CompetencyRepository }>,
): Promise<readonly CompetencyDefinition[]> {
  return dependencies.competencies.listCurrent(input);
}
