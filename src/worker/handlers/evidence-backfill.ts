import "server-only";
import type { Db, ObjectId } from "mongodb";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import {
  ActivityAttemptMongoRepository,
  LearningActivityMongoRepository,
} from "@/server/modules/learning";
import { projectEvidenceSource } from "@/server/modules/learning/application/evidence/list-evidence-sources";
import { createEvidenceRecords } from "@/server/modules/progress-competencies/application/evidence/ingest-learning-evidence";
import { progressEvidenceSchema } from "@/server/modules/progress-competencies/domain/evidence/progress-evidence";

type Backfill = {
  _id: string;
  mappingId: string;
  revision: number;
  activityId: string;
  versionId: string;
  approvedAt: Date;
  state: string;
  cursor?: ObjectId | null;
};
export async function backfill(db: Db) {
  const queue = db.collection<Backfill>("vc_evidence_backfills");
  const job = await queue.findOne(
    { state: "pending" },
    { sort: { approvedAt: 1 } },
  );
  if (!job) return;
  const runtime = await getProgressCompetenciesRuntime();
  const mapping = await runtime.mappings.latest(job.mappingId);
  if (
    !mapping ||
    mapping.approvalReference !== job._id ||
    mapping.revision !== job.revision ||
    mapping.sourceActivityId !== job.activityId ||
    mapping.sourcePublishedVersionId !== job.versionId ||
    mapping.retiredAt
  )
    throw new Error("Approved mapping changed");
  const rows = await db
    .collection("activity_attempts")
    .find(
      {
        activityId: job.activityId,
        publishedVersionId: job.versionId,
        status: "completed",
        completedAt: { $lt: mapping.authoredAt },
        ...(job.cursor ? { _id: { $gt: job.cursor } } : {}),
      },
      { projection: { learnerUserId: 1 } },
    )
    .sort({ _id: 1 })
    .limit(25)
    .toArray();
  const attempts = new ActivityAttemptMongoRepository(db);
  const activities = new LearningActivityMongoRepository(db);
  const evidence: ReturnType<typeof createEvidenceRecords> = [];
  for (const row of rows) {
    const attempt = await attempts.findByIdForLearner({
      attemptId: row._id.toHexString(),
      learnerUserId: row.learnerUserId,
    });
    if (!attempt) continue;
    const source = await projectEvidenceSource(attempt, activities);
    if (
      !source.sourceVersionVerified ||
      !source.completedAt ||
      source.activityVersion !== mapping.sourceActivityVersion ||
      source.activityType !== mapping.activityType
    )
      continue;
    evidence.push(
      ...createEvidenceRecords(source, mapping, new Date(), undefined).map(
        (item) => progressEvidenceSchema.parse(item),
      ),
    );
  }
  const ops = await getPlatformOperationsRuntime();
  await ops.withAuditTransaction(async (session, audit) => {
    const saved = await queue.updateOne(
      { _id: job._id, state: "pending", cursor: job.cursor ?? null },
      {
        $set: {
          state: rows.length < 25 ? "completed" : "pending",
          cursor: rows.at(-1)?._id ?? null,
        },
      },
      { session },
    );
    if (!saved.matchedCount) throw new Error("Backfill changed");
    const current = await db.collection("progress_evidence_mappings").findOne(
      {
        id: mapping.id,
        revision: mapping.revision,
        approvalReference: job._id,
        retiredAt: null,
      },
      { session },
    );
    if (!current) throw new Error("Mapping unavailable");
    let count = 0;
    for (const item of evidence) {
      if (
        !(await db
          .collection<{ _id: string }>("vc_identity_users")
          .findOne({ _id: item.learnerUserId, status: "active" }, { session }))
      )
        continue;
      const {
        learnerUserId,
        sourceAttemptId,
        competencyId,
        itemId,
        classification,
      } = item;
      const result = await db.collection("progress_evidence").updateOne(
        {
          learnerUserId,
          sourceAttemptId,
          competencyId,
          itemId,
          classification,
        },
        { $setOnInsert: { ...item } },
        { session, upsert: true },
      );
      count += result.upsertedCount;
    }
    await audit({
      actorKind: "system",
      actorId: "system:maintenance",
      action: "competency.backfill.batch",
      resourceId: job._id,
      resourceType: "approval_request",
      outcome: "success",
      reason:
        "Mapping " +
        mapping.id +
        " revision " +
        mapping.revision +
        " · " +
        count +
        " new records",
    });
  });
}
