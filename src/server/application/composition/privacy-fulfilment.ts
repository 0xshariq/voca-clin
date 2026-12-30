import "server-only";
import { type ClientSession, type Db, ObjectId } from "mongodb";
import {
  type ConsentRecord,
  createWithdrawalRecord,
} from "@/server/modules/learner-profile-goals/domain/consent/consent-record";
import {
  consentRecordsCollectionName,
  consentSequenceCounterId,
  consentSequenceCountersCollectionName,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/consent-mongo-repository";
import {
  consentWriteGateCollectionName,
  consentWriteGateId,
} from "@/server/modules/learner-profile-goals/infrastructure/persistence/mongodb/consent-write-gate";
import { profileUpdateSchema } from "@/shared/schemas/learner-profile-goals/profile-update";
import type { PrivacyRequest } from "./privacy";
export async function fulfilPrivacy(
  db: Db,
  session: ClientSession,
  item: PrivacyRequest,
  operation: string,
  form: FormData,
) {
  const at = new Date();
  if (
    item.status !== "reviewed" ||
    !(await db
      .collection<{ _id: string }>("vc_identity_users")
      .findOneAndUpdate(
        { _id: item.userId, status: "active" },
        { $set: { privacyCheckedAt: at } },
        { session },
      ))
  )
    throw new Error("Active reviewed request required");
  if (operation === "correct" && item.kind === "Correction") {
    const displayName = profileUpdateSchema.shape.displayName.parse(
      form.get("displayName"),
    );
    const result = await db
      .collection("learner_profiles")
      .updateOne(
        { userId: item.userId },
        { $set: { displayName, updatedAt: at } },
        { session },
      );
    if (!result.matchedCount) throw new Error("Profile unavailable");
    return "Your display name was corrected.";
  }
  if (
    operation === "withdraw" &&
    item.kind === "Consent withdrawal" &&
    item.consentGrantId
  ) {
    const history = db.collection<
      Omit<ConsentRecord, "id"> & { sequence: number }
    >(consentRecordsCollectionName);
    const grant = await history.findOne(
      {
        _id: new ObjectId(item.consentGrantId),
        userId: item.userId,
        decision: "granted",
      },
      { session },
    );
    if (!grant) throw new Error("Consent unavailable");
    const gate = await db
      .collection<{ _id: string }>(consentWriteGateCollectionName)
      .updateOne(
        { _id: consentWriteGateId, paused: false },
        { $inc: { privacyWrites: 1 } },
        { session },
      );
    if (!gate.matchedCount) throw new Error("Consent writes paused");
    const counter = await db
      .collection<{ _id: string; sequence: number }>(
        consentSequenceCountersCollectionName,
      )
      .findOneAndUpdate(
        { _id: consentSequenceCounterId(grant), sequence: grant.sequence },
        { $inc: { sequence: 1 } },
        { session, returnDocument: "after" },
      );
    if (!counter) throw new Error("Consent changed");
    const _id = new ObjectId();
    const { id, ...record } = createWithdrawalRecord({
      id: _id.toHexString(),
      activeGrant: { ...grant, id: item.consentGrantId },
      recordedAt: at,
    });
    await history.insertOne(
      { ...record, _id, sequence: counter.sequence },
      { session },
    );
    return "Your consent was withdrawn.";
  }
  if (operation === "resolve" && item.kind === "Grievance")
    return "Your grievance was resolved.";
  throw new Error("Unsupported request");
}
