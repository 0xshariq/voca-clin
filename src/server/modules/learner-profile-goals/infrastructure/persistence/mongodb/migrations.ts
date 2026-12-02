import type { ObjectId } from "mongodb";
import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import {
  consentRecordsCollectionName,
  consentSequenceCounterId,
  consentSequenceCountersCollectionName,
} from "./consent-mongo-repository";
import { withConsentWritesPaused } from "./consent-write-gate";
import { learnerProfilesCollectionName } from "./profile-mongo-repository";

export const learnerProfileGoalsMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-01-learner-profile-goals-001",
    description:
      "Add unique profile ownership and append-only consent history indexes",
    async up(database) {
      await database
        .collection(learnerProfilesCollectionName)
        .createIndex(
          { userId: 1 },
          { unique: true, name: "unique_profile_user" },
        );
      await database.collection(consentRecordsCollectionName).createIndex(
        {
          userId: 1,
          purposeId: 1,
          dataCategoryId: 1,
          recordedAt: -1,
          _id: -1,
        },
        { name: "consent_history_by_user_purpose_category" },
      );
    },
  },
  {
    version: "2026-12-01-learner-profile-goals-002",
    description:
      "Backfill per-purpose consent order and index accepted decisions",
    async up(database) {
      await withConsentWritesPaused(
        database,
        "2026-12-01-learner-profile-goals-002",
        async () => {
          const records = database.collection<{
            _id: ObjectId;
            userId: string;
            purposeId: string;
            dataCategoryId: string;
            recordedAt: Date;
          }>(consentRecordsCollectionName);
          const counters = database.collection<{
            _id: string;
            sequence: number;
          }>(consentSequenceCountersCollectionName);

          let currentCounterId: string | undefined;
          let sequence = 0;
          // Legacy timestamp ties have no decision sequence, so withdrawals sort last.
          const cursor = records.find({}).sort({
            userId: 1,
            purposeId: 1,
            dataCategoryId: 1,
            recordedAt: 1,
            decision: 1,
            _id: 1,
          });

          for await (const record of cursor) {
            const counterId = consentSequenceCounterId(record);
            if (counterId !== currentCounterId) {
              if (currentCounterId !== undefined) {
                await counters.updateOne(
                  { _id: currentCounterId },
                  { $set: { sequence } },
                  { upsert: true },
                );
              }
              currentCounterId = counterId;
              sequence = 0;
            }
            sequence += 1;
            await records.updateOne(
              { _id: record._id },
              { $set: { sequence } },
            );
          }

          if (currentCounterId !== undefined) {
            await counters.updateOne(
              { _id: currentCounterId },
              { $set: { sequence } },
              { upsert: true },
            );
          }

          const indexes = await database
            .collection(consentRecordsCollectionName)
            .listIndexes()
            .toArray();
          if (
            indexes.some(
              (index) =>
                index.name === "consent_history_by_user_purpose_category",
            )
          ) {
            await database
              .collection(consentRecordsCollectionName)
              .dropIndex("consent_history_by_user_purpose_category");
          }
          await database.collection(consentRecordsCollectionName).createIndex(
            {
              userId: 1,
              purposeId: 1,
              dataCategoryId: 1,
              sequence: -1,
            },
            {
              unique: true,
              name: "consent_latest_by_user_purpose_category",
            },
          );
          await database.collection(consentRecordsCollectionName).createIndex(
            {
              userId: 1,
              recordedAt: -1,
              purposeId: 1,
              dataCategoryId: 1,
              sequence: -1,
            },
            { name: "consent_history_by_user" },
          );
        },
      );
    },
  },
];
