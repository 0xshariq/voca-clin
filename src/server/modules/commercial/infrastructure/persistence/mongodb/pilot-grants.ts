import "server-only";
import type { ClientSession, Db } from "mongodb";
import { entitlementGrantsCollectionName } from "./entitlement-grant-mongo-repository";

export const pilotId = "india-pilot-1";
export const pilotDuration = 30 * 86400000;

export async function reservePilotParticipant(
  db: Db,
  session: ClientSession,
  userId: string,
  now: Date,
) {
  const participants = db.collection<{ _id: string; createdAt: Date }>(
    "vc_pilot_participants",
  );
  const result = await participants.updateOne(
    { _id: userId },
    { $setOnInsert: { createdAt: now } },
    { session, upsert: true },
  );
  const policy = await db
    .collection<{
      _id: string;
      startedAt: Date;
      participants: number;
      maximumParticipants?: number;
    }>("vc_pilot_limits")
    .findOneAndUpdate(
      { _id: pilotId },
      {
        $setOnInsert: { startedAt: now },
        $inc: { participants: result.upsertedCount },
      },
      { upsert: true, session, returnDocument: "after" },
    );
  if (
    !policy ||
    policy.participants > (policy.maximumParticipants ?? 100) ||
    now.getTime() >= policy.startedAt.getTime() + pilotDuration
  )
    throw new Error("Pilot limit reached");
  return new Date(policy.startedAt.getTime() + pilotDuration);
}

export async function provisionSponsorship(
  db: Db,
  session: ClientSession,
  input: {
    userId: string;
    organizationId: string;
    approvalId: string;
    issuanceId?: string;
    at: Date;
    endsAt: Date;
  },
) {
  const { userId, organizationId, approvalId, at, endsAt } = input;
  const end = await reservePilotParticipant(db, session, userId, at);
  const expires = new Date(Math.min(endsAt.getTime(), end.getTime()));
  if (expires <= at) throw new Error("Sponsorship expired");
  const grants = db.collection<{
    _id: string;
    subjectUserId: string;
    source: { kind: string; organizationId: string };
    capabilities: string[];
    startsAt: Date;
    endsAt: Date;
    revokedAt: Date | null;
    policy: string;
    approvalRequestId: string;
  }>(entitlementGrantsCollectionName);
  const id = input.issuanceId ?? approvalId + ":" + userId;
  await grants.updateOne(
    { _id: id },
    {
      $setOnInsert: {
        subjectUserId: userId,
        source: { kind: "organization", organizationId },
        capabilities: ["learn", "examinations"],
        startsAt: at,
        endsAt: expires,
        revokedAt: null,
        policy: pilotId,
        approvalRequestId: approvalId,
      },
    },
    { session, upsert: true },
  );
}
