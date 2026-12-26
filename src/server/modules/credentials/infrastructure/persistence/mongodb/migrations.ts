import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { credentialClaimsCollectionName } from "./credential-claim-mongo-repository";
import {
  credentialHistoryCollectionName,
  credentialsCollectionName,
} from "./credential-mongo-repository";

export const credentialMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-26-credentials-001",
    description:
      "Add unique credential issuance, append-only history and claim indexes",
    async up(database) {
      const credentials = database.collection(credentialsCollectionName);
      await credentials.createIndex(
        { learnerUserId: 1, sourceEnrolmentId: 1 },
        { unique: true, name: "unique_credential_source_enrolment" },
      );
      await credentials.createIndex(
        { learnerUserId: 1, issuedAt: -1, _id: -1 },
        { name: "credential_learner_issued" },
      );
      await database
        .collection(credentialHistoryCollectionName)
        .createIndex(
          { credentialId: 1, sequence: 1 },
          { unique: true, name: "unique_credential_history_sequence" },
        );
      await database
        .collection(credentialClaimsCollectionName)
        .createIndex(
          { learnerUserId: 1, updatedAt: -1, _id: -1 },
          { name: "credential_claim_learner_updated" },
        );
    },
  },
];
