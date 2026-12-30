import { randomBytes } from "node:crypto";
import "server-only";
import type { Db } from "mongodb";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { retentionAuthorized } from "@/server/application/composition/retention-policy";
export async function cleanupInvitationTokens(db: Db, at: Date) {
  if (!retentionAuthorized(db)) return;
  const runtime = await getPlatformOperationsRuntime();
  for (const [name, field] of [
    ["vc_staff_invitations", "tokenHash"],
    ["organization_invitations", "tokenDigest"],
  ]) {
    const records = db.collection(name);
    const filter = {
      tokenRemovedAt: { $exists: false },
      [field]: { $exists: true },
      $or: [{ expiresAt: { $lte: at } }, { status: "revoked" }],
    };
    const rows = await records
      .find(filter, { projection: { _id: 1 } })
      .limit(50)
      .toArray();
    if (!rows.length) continue;
    await runtime.withAuditTransaction(async (session, audit) => {
      let count = 0;
      for (const row of rows) {
        const result = await records.updateOne(
          { ...filter, _id: row._id },
          {
            $set: {
              [field]: randomBytes(32).toString("hex"),
              tokenRemovedAt: at,
            },
          },
          { session },
        );
        count += result.modifiedCount;
      }
      await audit({
        actorId: "system:maintenance",
        actorKind: "system",
        action: "identity.invitation.tokens_removed",
        resourceType: "retention",
        resourceId: name,
        reason: "Invalidated tokens removed: " + count,
        outcome: "success",
      });
    });
  }
}

// Called with the post-backup decision ledger held by the recovery operator.
export async function checkRestoredRetention(
  db: Db,
  ledger: readonly {
    userId: string;
    category: import("@/server/application/composition/profile-retention").RetentionCategory;
    operation: "hold" | "release" | "erase";
  }[],
) {
  const { retentionTarget } = await import(
    "@/server/application/composition/profile-retention"
  );
  const latest = new Map(
    ledger.map((e) => [JSON.stringify([e.userId, e.category]), e]),
  );
  for (const entry of latest.values()) {
    const { category, userId, operation } = entry;
    const key =
      category === "profile" ? userId : JSON.stringify([userId, category]);
    const hold = await db
      .collection<{ _id: string }>("vc_profile_holds")
      .findOne({ _id: key, releasedAt: { $exists: false } });
    if (Boolean(hold) !== (operation === "hold"))
      throw new Error("Hold reconciliation required");
    if (operation === "erase") {
      const [name, filter] = retentionTarget(userId, category);
      if (
        (await db.collection(name).findOne(filter)) ||
        !(await db
          .collection<{ _id: string }>("vc_profile_retention")
          .findOne({ _id: key, erasedAt: { $exists: true } }))
      )
        throw new Error("Erasure reconciliation required");
    }
  }
}
