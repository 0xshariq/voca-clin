import "server-only";
import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "../../modules/audit-oversight";
export async function recordProtectedDenial(
  database: Db,
  actorId: string,
  resourceId: string,
  emergency: boolean,
) {
  const resourceType = emergency
    ? "emergency_access_grant"
    : "privileged_access_grant";
  const now = new Date();
  const key = createHash("sha256")
    .update(
      JSON.stringify([
        actorId,
        resourceType,
        resourceId,
        Math.floor(now.getTime() / 60000),
      ]),
    )
    .digest("hex");
  const session = database.client.startSession();
  try {
    await session.withTransaction(async () => {
      const record = await database
        .collection<{ _id: string }>("vc_denial_windows")
        .updateOne(
          { _id: key },
          {
            $setOnInsert: { expiresAt: new Date(now.getTime() + 120000) },
            $inc: { attempts: 1 },
          },
          { upsert: true, session },
        );
      if (!record.upsertedCount) return;
      await appendAuditRecord(
        {
          actorId,
          actorKind: "user",
          action: "privileged_access.denied",
          resourceType,
          resourceId,
          outcome: "denied",
          reason:
            "Protected resource view denied by the current authorization checks.",
        },
        {
          repository: new AuditRecordMongoRepository(
            database,
            new Sha256AuditIntegrityVerifier(),
            session,
          ),
        },
      );
    });
  } finally {
    await session.endSession();
  }
}
