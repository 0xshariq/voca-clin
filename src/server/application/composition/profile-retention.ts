import "server-only";
import type { ClientSession, Db } from "mongodb";
import { learnerProfilesCollectionName } from "../../modules/learner-profile-goals/infrastructure/persistence/mongodb/profile-mongo-repository";

export type ProfileHold = {
  _id: string;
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
  const holds = db.collection<ProfileHold>("vc_profile_holds");
  const profile = db.collection(learnerProfilesCollectionName);
  // All decisions for one profile contend on the same document.
  const guard = await db
    .collection<{ _id: string; erasedAt?: Date }>("vc_profile_retention")
    .findOneAndUpdate(
      { _id: userId },
      { $inc: { revision: 1 } },
      { session, upsert: true, returnDocument: "after" },
    );
  if (!guard || guard.erasedAt) throw new Error("Profile unavailable.");
  const current = await holds.findOne(
    { _id: userId, releasedAt: { $exists: false } },
    { session },
  );
  if (operation === "hold") {
    if (
      current ||
      !(await profile.findOne({ userId }, { session, projection: { _id: 1 } }))
    )
      throw new Error("Profile unavailable.");
    const hold = {
      owner: actor,
      reason,
      evidence,
      effectiveAt: at,
      reviewAt: new Date(+at + 90 * 86400000),
    };
    await holds.updateOne(
      { _id: userId },
      { $set: hold, $unset: { releasedAt: "" } },
      { session, upsert: true },
    );
    return;
  }
  if (operation === "release") {
    if (!current) throw new Error("No active hold.");
    await holds.updateOne(
      { _id: userId },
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
  const removed = await profile.deleteOne({ userId }, { session });
  if (!removed.deletedCount) throw new Error("Profile unavailable.");
  await db
    .collection<{ _id: string }>("vc_profile_retention")
    .updateOne({ _id: userId }, { $set: { erasedAt: at } }, { session });
}
