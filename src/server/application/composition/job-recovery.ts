import "server-only";
import { createHash } from "node:crypto";
import { type ClientSession, type Db, ObjectId } from "mongodb";
import { noticeSources } from "@/server/infrastructure/persistence/mongodb/notice-delivery";

const sources = {
  maintenance: "vc_local_jobs",
  participation: "vc_participation_jobs",
  assignment: "assignment_outbox",
  ...noticeSources,
};
type Source = keyof typeof sources;
type Failure = { source: Source; id: string; failure: string };
const embedded = (source: Source) => source in noticeSources;
function failed(source: Source) {
  return embedded(source)
    ? { "notice.state": "failed" }
    : { state: source === "assignment" ? "failed" : "dead" };
}
export async function failedJobs(db: Db) {
  const results: Failure[] = [];
  for (const source of Object.keys(sources) as Source[]) {
    if (source === "enquiry") continue;
    const rows = await db
      .collection(sources[source])
      .find(failed(source), {
        projection: { _id: 1, dueAt: 1, "notice.dueAt": 1 },
      })
      .limit(50)
      .toArray();
    for (const row of rows)
      results.push({
        source,
        id: String(row._id),
        failure: String(+(row.notice?.dueAt ?? row.dueAt)),
      });
  }
  return results;
}
type Receipt = Failure & {
  _id: string;
  actor: string;
  at: Date;
  verifiedBy?: string;
  verifiedAt?: Date;
};
export async function pendingChecks(db: Db) {
  return db
    .collection<Receipt>("vc_recovery_receipts")
    .find({ verifiedBy: { $exists: false } })
    .sort({ at: 1 })
    .limit(50)
    .toArray();
}
export async function recoverJob(
  db: Db,
  session: ClientSession,
  input: {
    source: string;
    id: string;
    failure: string;
    actor: string;
    verify: boolean;
  },
) {
  if (!Object.hasOwn(sources, input.source)) throw new Error("Unknown source");
  const source = input.source as Source;
  const _id =
    source === "institutionInvitation" ? new ObjectId(input.id) : input.id;
  const receipts = db.collection<Receipt>("vc_recovery_receipts");
  const key = createHash("sha256")
    .update(JSON.stringify([source, input.id, input.failure]))
    .digest("hex");
  const records = db.collection<{
    _id: string | ObjectId;
    state: string;
    notice?: { state: string };
    completedAt?: Date;
  }>(sources[source]);
  const at = new Date();
  if (input.verify) {
    const row = await records.findOne(
      { _id },
      { session, projection: { state: 1, "notice.state": 1, completedAt: 1 } },
    );
    const state = embedded(source) ? row?.notice?.state : row?.state;
    if (source === "maintenance" && !row?.completedAt)
      throw new Error("Worker has not completed a run");
    if (
      source === "participation"
        ? row
        : !["ready", "completed", "cancelled"].includes(state ?? "")
    )
      throw new Error("Recovery is incomplete");
    const saved = await receipts.updateOne(
      { _id: key, actor: { $ne: input.actor }, verifiedBy: { $exists: false } },
      { $set: { verifiedBy: input.actor, verifiedAt: at } },
      { session },
    );
    if (!saved.matchedCount)
      throw new Error("Independent verification required");
  } else {
    const prefix = embedded(source) ? "notice." : "";
    const updated = await records.updateOne(
      {
        _id,
        ...failed(source),
        [prefix + "dueAt"]: new Date(Number(input.failure)),
      },
      {
        ...(source === "maintenance" ? { $unset: { completedAt: "" } } : {}),
        $set: {
          [prefix + "state"]: source === "maintenance" ? "ready" : "pending",
          [prefix + "dueAt"]: at,
          [prefix +
            (source === "maintenance" || source === "participation"
              ? "failures"
              : "attempts")]: 0,
        },
      },
      { session },
    );
    if (!updated.matchedCount) throw new Error("Stale recovery");
    await receipts.insertOne(
      {
        _id: key,
        source,
        id: input.id,
        actor: input.actor,
        at,
        failure: input.failure,
      },
      { session },
    );
  }
  return key;
}
