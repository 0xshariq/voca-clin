import "server-only";

import type { Db, Document } from "mongodb";
import type { MeaningfulActivityKind } from "../../../domain/session-policy";
import type {
  MeaningfulActivityRecord,
  MeaningfulActivityRepository,
} from "../../../ports/meaningful-activity-repository";

export const meaningfulActivityCollection = "vc_session_meaningful_activity";

type MeaningfulActivityDocument = Document & {
  userId: string;
  sessionId: string;
  lastMeaningfulAt: Date;
  kind: MeaningfulActivityKind;
};

export class MeaningfulActivityMongoRepository
  implements MeaningfulActivityRepository
{
  constructor(private readonly database: Db) {}

  async record(
    input: Readonly<{
      userId: string;
      sessionId: string;
      kind: MeaningfulActivityKind;
      at: Date;
    }>,
  ): Promise<MeaningfulActivityRecord> {
    const collection = this.database.collection<MeaningfulActivityDocument>(
      meaningfulActivityCollection,
    );
    const document = await collection.findOneAndUpdate(
      { userId: input.userId, sessionId: input.sessionId },
      {
        $max: { lastMeaningfulAt: input.at },
        $set: { kind: input.kind },
        $setOnInsert: { userId: input.userId, sessionId: input.sessionId },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!document) {
      throw new Error("Unable to persist meaningful session activity.");
    }
    return {
      userId: document.userId,
      sessionId: document.sessionId,
      lastMeaningfulAt: document.lastMeaningfulAt,
    };
  }

  async find(
    input: Readonly<{ userId: string; sessionId: string }>,
  ): Promise<MeaningfulActivityRecord | null> {
    const document = await this.database
      .collection<MeaningfulActivityDocument>(meaningfulActivityCollection)
      .findOne({ userId: input.userId, sessionId: input.sessionId });
    if (!document) return null;
    return {
      userId: document.userId,
      sessionId: document.sessionId,
      lastMeaningfulAt: document.lastMeaningfulAt,
    };
  }
}
