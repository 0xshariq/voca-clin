import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import { authIdentitiesCollection } from "./auth-identity-mongo-repository";
import { clerkWebhookReceiptsCollection } from "./clerk-webhook-receipt-mongo-repository";
import { identitySubjectStatesCollection } from "./identity-subject-state-mongo-repository";
import { meaningfulActivityCollection } from "./meaningful-activity-mongo-repository";

export const identityAccessMigrations: readonly MongoMigration[] = [
  {
    version: "2026-11-29-identity-access-001",
    description: "Add unique indexes for internal and Clerk identity mappings",
    async up(database) {
      await database
        .collection(authIdentitiesCollection)
        .createIndex(
          { provider: 1, subjectId: 1 },
          { unique: true, name: "unique_provider_subject" },
        );
      await database
        .collection(authIdentitiesCollection)
        .createIndex(
          { provider: 1, userId: 1 },
          { unique: true, name: "unique_provider_user" },
        );
      await database
        .collection(clerkWebhookReceiptsCollection)
        .createIndex(
          { eventId: 1 },
          { unique: true, name: "unique_clerk_webhook_event" },
        );
    },
  },
  {
    version: "2026-11-30-identity-subject-state-002",
    description: "Track active and deleted provider subject states",
    async up(database) {
      await database
        .collection(identitySubjectStatesCollection)
        .createIndex(
          { provider: 1, subjectId: 1 },
          { unique: true, name: "unique_provider_subject_state" },
        );
    },
  },
  {
    version: "2026-12-28-identity-access-003",
    description: "Track meaningful session activity per user session",
    async up(database) {
      await database
        .collection(meaningfulActivityCollection)
        .createIndex(
          { userId: 1, sessionId: 1 },
          { unique: true, name: "unique_session_meaningful_activity" },
        );
    },
  },
];
