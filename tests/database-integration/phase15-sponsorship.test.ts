import { ObjectId } from "mongodb";
import { expect, it } from "vitest";
import { hasSponsoredAccess } from "@/server/application/composition/sponsorship";
import {
  pilotDuration,
  provisionSponsorship,
  reservePilotParticipant,
} from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";
import { createMongoTestDatabase } from "../helpers/mongodb-test-database";

it("reserves a unique learner once across institutions and preserves renewal provenance", async () => {
  const test = await createMongoTestDatabase();
  const db = test.database;
  const at = new Date();
  const first = new ObjectId();
  const second = new ObjectId();
  try {
    await db
      .collection("organizations")
      .insertMany(
        [first, second].map((_id) => ({ _id, status: "active", pilot: true })),
      );
    const issue = (organizationId: string, approvalId: string) =>
      db.client.withSession((session) =>
        session.withTransaction(async () => {
          await provisionSponsorship(db, session, {
            organizationId,
            approvalId,
            userId: "learner",
            at,
            endsAt: new Date(at.getTime() + pilotDuration),
          });
        }),
      );
    await Promise.all([
      issue(first.toHexString(), "one"),
      issue(second.toHexString(), "two"),
    ]);
    await issue(first.toHexString(), "one");
    await issue(first.toHexString(), "renewal");
    expect(await db.collection("entitlement_grants").countDocuments()).toBe(3);
    expect(
      (await db.collection("vc_pilot_limits").findOne({}))?.participants,
    ).toBe(1);
    expect(
      await hasSponsoredAccess(db, first.toHexString(), "learner", "learn", at),
    ).toBe(true);
    expect(
      await hasSponsoredAccess(db, first.toHexString(), "other", "learn", at),
    ).toBe(false);
    expect(
      await hasSponsoredAccess(
        db,
        first.toHexString(),
        "learner",
        "learn",
        new Date(at.getTime() + pilotDuration),
      ),
    ).toBe(false);
    await db
      .collection("organizations")
      .updateOne({ _id: first }, { $set: { status: "suspended" } });
    expect(
      await hasSponsoredAccess(db, first.toHexString(), "learner", "learn", at),
    ).toBe(false);
    expect(
      await hasSponsoredAccess(
        db,
        second.toHexString(),
        "learner",
        "learn",
        at,
      ),
    ).toBe(true);
    await db
      .collection("vc_pilot_limits")
      .updateOne({}, { $set: { participants: 100 } });
    await expect(
      db.client.withSession((session) =>
        session.withTransaction(() =>
          reservePilotParticipant(db, session, "next", at),
        ),
      ),
    ).rejects.toThrow("Pilot limit");
    expect(await db.collection("vc_pilot_participants").countDocuments()).toBe(
      1,
    );
  } finally {
    await test.close();
  }
});
