import type { CompetencyDefinition } from "../domain/competency/competency";

export interface CompetencyRepository {
  createFirstVersion(definition: CompetencyDefinition): Promise<boolean>;
  appendVersion(input: {
    definition: CompetencyDefinition;
    expectedCurrentVersion: number;
  }): Promise<boolean>;
  findVersion(input: {
    competencyId: string;
    version: number;
  }): Promise<CompetencyDefinition | null>;
  findCurrent(competencyId: string): Promise<CompetencyDefinition | null>;
  listCurrent(input?: {
    afterId?: string;
    limit?: number;
  }): Promise<readonly CompetencyDefinition[]>;
}
