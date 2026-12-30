import "server-only";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { entitlementGrantsCollectionName } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import {
  pilotDuration,
  pilotId,
} from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";
import type { Eligibility, Version } from "@/server/modules/examinations";
import { eligibleAt } from "@/server/modules/examinations";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import { assessmentPolicy } from "./examinations";
import { getPlatformOperationsRuntime } from "./platform-operations";
export { pilotId, pilotDuration };
export type PilotRequest = {
  _id: string;
  policy: string;
  confirmedAt: Date;
  status: "pending" | "approved";
  requestId?: string;
};
export async function pilotRequests() {
  return (await getDatabase()).collection<PilotRequest>("vc_pilot_requests");
}

export async function provisionPracticeEligibility(
  version: Version,
  userId: string,
  at: Date,
) {
  if (
    version.owner.kind !== "platform" ||
    version.definition.visibility !== "eligible_platform" ||
    version.definition.purpose !== "practice"
  )
    return;
  const runtime = await getPlatformOperationsRuntime();
  const db = runtime.database;
  const grantFilter = {
    subjectUserId: userId,
    "source.kind": "personal",
    "source.userId": userId,
    policy: pilotId,
    capabilities: "examinations",
    startsAt: { $lte: at },
    endsAt: { $gt: at },
    revokedAt: null,
  };
  const grants = db.collection(entitlementGrantsCollectionName);
  if (
    !(await grants.findOne(grantFilter, { projection: { _id: 1 } })) ||
    !(await (await assessmentPolicy(db)).publish(version))
  )
    return;
  await runtime.withAuditTransaction(async (session, audit) => {
    const grant = await grants.findOne(grantFilter, { session });
    if (
      !grant ||
      (await new UserMongoRepository(db, session).findById(userId))?.status !==
        "active"
    )
      return;
    const records = db.collection<Eligibility>("examination_eligibility");
    await db.collection<{ _id: string }>("vc_resource_capacity").updateOne(
      {
        _id: JSON.stringify([
          "eligibility",
          userId,
          version.id,
          version.version,
        ]),
      },
      { $inc: { revision: 1 } },
      { upsert: true, session },
    );
    const history = await records
      .find(
        { learner: userId, examId: version.id, version: version.version },
        { session },
      )
      .toArray();
    if (
      eligibleAt(history, at.getTime()) ||
      history.some((item) => item.revokedAt)
    )
      return;
    const id = "pilot:" + userId + ":" + version.version + ":" + history.length;
    const end = new Date(
      Math.min(at.getTime() + pilotDuration, grant.endsAt.getTime()),
    );
    await records.insertOne(
      {
        id,
        learner: userId,
        examId: version.id,
        version: version.version,
        issuedBy: "system:pilot",
        issuedAt: at,
        provenance: id,
        startsAt: at,
        endsAt: end,
        revokedAt: null,
      },
      { session },
    );
    await audit({
      actorId: "system:pilot",
      actorKind: "system",
      action: "examination.eligibility.issued",
      resourceType: "examination_eligibility",
      resourceId: id,
      outcome: "success",
      reason: "Approved free practice version for a current pilot participant.",
    });
  });
}
