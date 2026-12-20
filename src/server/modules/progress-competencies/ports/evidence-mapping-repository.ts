import type { EvidenceMapping } from "../domain/evidence/evidence-mapping";

export interface EvidenceMappingRepository {
  create(mapping: EvidenceMapping): Promise<void>;
  findForSource(input: {
    sourceActivityId: string;
    sourcePublishedVersionId: string;
    sourceActivityVersion: number;
    activityType: EvidenceMapping["activityType"];
  }): Promise<readonly EvidenceMapping[]>;
}
