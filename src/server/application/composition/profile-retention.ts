import "server-only";
import type { ClientSession, Db } from "mongodb";
import { learnerProfilesCollectionName } from "../../modules/learner-profile-goals/infrastructure/persistence/mongodb/profile-mongo-repository";
import { retentionAuthorized } from "./retention-policy";

export const retentionCategories = [
  "profile",
  "goals",
  "notifications",
  "external-claims",
  "personal-learning",
  "personal-examinations",
] as const;
export type RetentionCategory = (typeof retentionCategories)[number];
export type ProfileHold = {
  _id: string;
  userId?: string;
  category?: RetentionCategory;
  owner: string;
  reason: string;
  evidence: string;
  effectiveAt: Date;
  reviewAt: Date;
  releasedAt?: Date;
};

export async function changeProfileRetention(
  db: Db,
  session: ClientSession,
  input: {
    userId: string;
    category?: RetentionCategory;
    actor: string;
    reason: string;
    evidence: string;
    operation: "hold" | "release" | "erase";
    at: Date;
  },
) {
  const { userId, actor, reason, evidence, operation, at } = input;
  if (actor === userId || !reason.trim() || !evidence.trim())
    throw new Error("Invalid retention decision.");
  const category = input.category ?? "profile";
  const key =
    category === "profile" ? userId : JSON.stringify([userId, category]);
  const [name, filter] = retentionTarget(userId, category);
  const holds = db.collection<ProfileHold>("vc_profile_holds");
  const profile = db.collection(name);
  // A hold and any disposal of the same category must contend on one document.
  const guard = await db
    .collection<{ _id: string; erasedAt?: Date }>("vc_profile_retention")
    .findOneAndUpdate(
      { _id: key },
      { $inc: { revision: 1 } },
      { session, upsert: true, returnDocument: "after" },
    );
  if (!guard || guard.erasedAt) throw new Error("Profile unavailable.");
  const current = await holds.findOne(
    { _id: key, releasedAt: { $exists: false } },
    { session },
  );
  await db
    .collection("vc_retention_events")
    .insertOne(
      { userId, category, actor, at, reason, evidence, operation },
      { session },
    );
  if (operation === "hold") {
    if (
      current ||
      !(await profile.findOne(filter, { session, projection: { _id: 1 } }))
    )
      throw new Error("Profile unavailable.");
    const hold = {
      userId,
      category,
      owner: actor,
      reason,
      evidence,
      effectiveAt: at,
      reviewAt: new Date(+at + 90 * 86400000),
    };
    await holds.updateOne(
      { _id: key },
      { $set: hold, $unset: { releasedAt: "" } },
      { session, upsert: true },
    );
    return;
  }
  if (operation === "release") {
    if (!current) throw new Error("No active hold.");
    await holds.updateOne(
      { _id: key },
      { $set: { releasedAt: at } },
      { session },
    );
    return;
  }
  if (current) throw new Error("An active legal hold protects this profile.");
  if (
    !(await db
      .collection<{ _id: string }>("vc_identity_users")
      .findOne({ _id: userId, status: "deactivated" }, { session }))
  )
    throw new Error("Account closure required.");
  if (!retentionAuthorized(db))
    throw new Error("Legal and company retention approval required");
  if (category === "personal-learning") {
    const rows = await profile
      .find(filter, { session, projection: { _id: 1 } })
      .limit(1001)
      .toArray();
    if (rows.length > 1000) throw new Error("Manual review required");
    const ids = rows.map((item) => item._id.toHexString());
    await db.collection("activity_attempts").deleteMany(
      {
        learnerUserId: userId,
        learningEnrolmentId: { $in: ids },
        organizationAssignmentId: null,
      },
      { session },
    );
    await db.collection("progress_evidence").deleteMany(
      {
        learnerUserId: userId,
        enrollmentId: { $in: ids },
        assignmentId: null,
      },
      { session },
    );
  }
  const removed = await profile.deleteMany(filter, { session });
  if (category === "personal-examinations") {
    await db
      .collection("examination_start_requests")
      .deleteMany(
        { learner: userId, context: "personal:" + userId },
        { session },
      );
  }
  if (!removed.deletedCount) throw new Error("Records unavailable.");
  await db
    .collection<{ _id: string }>("vc_profile_retention")
    .updateOne(
      { _id: key },
      { $set: { erasedAt: at, userId, category, erasedBy: actor } },
      { session },
    );
}

export function retentionTarget(userId: string, category: RetentionCategory) {
  const records = {
    profile: [learnerProfilesCollectionName, { userId }],
    goals: ["learning_goals", { learnerUserId: userId }],
    notifications: ["notifications", { recipientUserId: userId }],
    "external-claims": [
      "external_credential_claims",
      { learnerUserId: userId },
    ],
    "personal-learning": [
      "learning_enrolments",
      { learnerUserId: userId, "context.kind": "personal" },
    ],
    "personal-examinations": [
      "examination_attempts",
      { learner: userId, context: "personal:" + userId },
    ],
  } as const;
  return records[category];
}
