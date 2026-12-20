import "server-only";

import { type Collection, type Db, type Document, ObjectId } from "mongodb";
import {
  type EvidenceMapping,
  evidenceMappingSchema,
} from "../../../domain/evidence/evidence-mapping";
import type { EvidenceMappingRepository } from "../../../ports/evidence-mapping-repository";

export const evidenceMappingsCollectionName = "progress_evidence_mappings";

type EvidenceMappingDocument = Document & {
  _id: ObjectId;
} & EvidenceMapping;

export class EvidenceMappingMongoRepository
  implements EvidenceMappingRepository
{
  private readonly collection: Collection<EvidenceMappingDocument>;

  constructor(database: Db) {
    this.collection = database.collection(evidenceMappingsCollectionName);
  }

  async create(mapping: EvidenceMapping): Promise<void> {
    await this.collection.insertOne({ _id: new ObjectId(), ...mapping });
  }

  async findForSource(input: {
    sourceActivityId: string;
    sourcePublishedVersionId: string;
    sourceActivityVersion: number;
    activityType: EvidenceMapping["activityType"];
  }): Promise<readonly EvidenceMapping[]> {
    const documents = await this.collection
      .find({
        sourceModule: "learning",
        sourceType: "activity_attempt",
        sourceActivityId: input.sourceActivityId,
        sourcePublishedVersionId: input.sourcePublishedVersionId,
        sourceActivityVersion: input.sourceActivityVersion,
        activityType: input.activityType,
      })
      .sort({ id: 1, revision: -1 })
      .toArray();
    return documents.map(toEvidenceMapping);
  }
}

function toEvidenceMapping(document: EvidenceMappingDocument): EvidenceMapping {
  return evidenceMappingSchema.parse({
    id: document.id,
    revision: document.revision,
    sourceModule: document.sourceModule,
    sourceType: document.sourceType,
    sourceActivityId: document.sourceActivityId,
    sourcePublishedVersionId: document.sourcePublishedVersionId,
    sourceActivityVersion: document.sourceActivityVersion,
    activityType: document.activityType,
    itemId: document.itemId,
    skill: document.skill,
    competencyId: document.competencyId,
    competencyVersion: document.competencyVersion,
    classification: document.classification,
    appliesToHistoricalSources: document.appliesToHistoricalSources,
    approvalReference: document.approvalReference,
    authoredAt: document.authoredAt,
    retiredAt: document.retiredAt,
  });
}
