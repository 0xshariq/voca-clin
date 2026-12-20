import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { competencyDefinitionsCollectionName } from "./competency-mongo-repository";
import { evidenceMappingsCollectionName } from "./evidence-mapping-mongo-repository";
import {
  evidenceCheckpointCollectionName,
  evidenceProcessingCollectionName,
  progressEvidenceCollectionName,
} from "./progress-evidence-mongo-repository";

export const progressCompetencyMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-19-progress-competencies-001",
    description:
      "Add versioned competency definitions and exact-source evidence mappings",
    async up(database) {
      await database
        .collection(competencyDefinitionsCollectionName)
        .createIndex(
          { id: 1, version: 1 },
          { unique: true, name: "unique_competency_definition_version" },
        );
      await database
        .collection(competencyDefinitionsCollectionName)
        .createIndex(
          { code: 1 },
          {
            unique: true,
            partialFilterExpression: { version: 1 },
            name: "unique_competency_code",
          },
        );
      await database
        .collection(competencyDefinitionsCollectionName)
        .createIndex(
          { id: 1, version: -1 },
          { name: "competency_latest_definition" },
        );
      await database
        .collection(competencyDefinitionsCollectionName)
        .createIndex(
          { code: 1, version: -1 },
          { name: "competency_definitions_by_code" },
        );
      await database
        .collection(evidenceMappingsCollectionName)
        .createIndex(
          { id: 1, revision: 1 },
          { unique: true, name: "unique_evidence_mapping_revision" },
        );
      await database.collection(evidenceMappingsCollectionName).createIndex(
        {
          sourceActivityId: 1,
          sourcePublishedVersionId: 1,
          sourceActivityVersion: 1,
          activityType: 1,
          id: 1,
          revision: -1,
        },
        { name: "evidence_mappings_by_exact_source" },
      );
    },
  },
  {
    version: "2026-12-19-progress-evidence-002",
    description:
      "Add idempotent learner evidence, processing state, and resumable checkpoints",
    async up(database) {
      await database.collection(progressEvidenceCollectionName).createIndex(
        {
          learnerUserId: 1,
          sourceAttemptId: 1,
          competencyId: 1,
          itemId: 1,
          classification: 1,
        },
        { unique: true, name: "unique_source_competency_evidence" },
      );
      await database
        .collection(progressEvidenceCollectionName)
        .createIndex(
          { learnerUserId: 1, occurredAt: 1, id: 1 },
          { name: "progress_evidence_history_by_learner" },
        );
      await database
        .collection(evidenceProcessingCollectionName)
        .createIndex(
          { learnerUserId: 1, sourceAttemptId: 1 },
          { unique: true, name: "unique_evidence_source_processing_state" },
        );
      await database
        .collection(evidenceProcessingCollectionName)
        .createIndex(
          { learnerUserId: 1, state: 1, updatedAt: -1 },
          { name: "evidence_processing_state_by_learner" },
        );
      await database
        .collection(evidenceCheckpointCollectionName)
        .createIndex(
          { learnerUserId: 1 },
          { unique: true, name: "unique_evidence_checkpoint_by_learner" },
        );
      await database
        .collection(evidenceCheckpointCollectionName)
        .createIndex(
          { leaseExpiresAt: 1 },
          { name: "evidence_checkpoint_lease_expiry" },
        );
    },
  },
];
