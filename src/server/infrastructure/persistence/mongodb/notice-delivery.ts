import "server-only";
import { randomUUID } from "node:crypto";
import { type Db, ObjectId } from "mongodb";

// The owning document and its delivery intent share one atomic write.
export const noticeSources = {
  approval: "vc_approval_requests",
  institutionApplication: "vc_institution_applications",
  staffInvitation: "vc_staff_invitations",
  institutionInvitation: "organization_invitations",
  queue: "vc_operational_work_items",
  enquiry: "vc_operational_work_items",
  emergency: "vc_emergency_access_grants",
  investigation: "vc_trust_safety_cases",
  appeal: "vc_trust_safety_appeals",
  privacy: "vc_privacy_requests",
} as const;
export type NoticeSource = keyof typeof noticeSources;

export function pendingNotice(version: number) {
  return { version, state: "pending", attempts: 0, dueAt: new Date() };
}

export function dueNotices(now: Date, source?: NoticeSource) {
  const kind =
    source === "enquiry"
      ? { "notice.kind": "enquiry" }
      : source === "queue"
        ? { "notice.kind": { $ne: "enquiry" } }
        : {};

  return {
    ...kind,
    $or: [
      {
        "notice.state": { $in: ["pending", "retry"] },
        "notice.dueAt": { $lte: now },
      },
      { "notice.state": "processing", "notice.leaseUntil": { $lte: now } },
    ],
  };
}

export async function deliverNotice(
  db: Db,
  source: NoticeSource,
  id: string,
  deliver: (version: number) => Promise<boolean>,
) {
  const records = db.collection<{
    _id: string | ObjectId;
    notice: ReturnType<typeof pendingNotice>;
  }>(noticeSources[source]);
  const _id = source === "institutionInvitation" ? new ObjectId(id) : id;
  const now = new Date();
  const lease = randomUUID();
  const current = await records.findOneAndUpdate(
    {
      _id,
      ...dueNotices(now, source),
    },
    {
      $set: {
        "notice.state": "processing",
        "notice.lease": lease,
        "notice.leaseUntil": new Date(now.getTime() + 60000),
      },
      $inc: { "notice.attempts": 1 },
    },
    { returnDocument: "after", projection: { notice: 1 } },
  );
  if (!current) return;
  const { version, attempts } = current.notice;
  const filter = { _id, "notice.lease": lease };
  let state: string;
  let dueAt = now;
  try {
    if (attempts > 5) throw new Error("Delivery limit");
    state = (await deliver(version)) ? "completed" : "cancelled";
  } catch {
    state = attempts >= 5 ? "failed" : "retry";
    const delay = [30000, 120000, 600000, 1800000][attempts - 1] ?? 0;
    dueAt = new Date(Date.now() + delay * (1 + Math.random() * 0.2));
  }
  await records.updateOne(filter, {
    $set: { "notice.state": state, "notice.dueAt": dueAt },
    $unset: { "notice.lease": "", "notice.leaseUntil": "" },
  });
  return state;
}
