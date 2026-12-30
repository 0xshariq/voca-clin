import "server-only";
import type { Db } from "mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import {
  createStaffMember,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";

export async function bootstrapOwner(
  db: Db,
  userId: string,
  authorization: string,
) {
  if (!authorization.trim() || authorization.length > 200)
    throw new Error("Company authorization required.");
  return db.client.withSession((session) =>
    session.withTransaction(async () => {
      const staff = new StaffMongoRepository(db, session);
      const users = new UserMongoRepository(db, session);
      if ((await users.findById(userId))?.status !== "active")
        throw new Error("Inactive identity.");
      const claims = db.collection<{
        _id: string;
        userId: string;
        createdAt: Date;
      }>("vc_owner_initialization");
      const prior = await claims.findOne({ _id: "initial-owner" }, { session });
      const existing = await staff.findByUserId(userId);
      if (
        existing?.status === "active" &&
        existing.roles.includes("platform_owner") &&
        (!prior || prior.userId === userId)
      )
        return false;
      if (
        prior ||
        existing ||
        (await db
          .collection("vc_staff_members")
          .findOne({ roles: "platform_owner" }, { session }))
      )
        throw new Error("Owner initialization unavailable.");
      const now = new Date();
      await claims.insertOne(
        { _id: "initial-owner", userId, createdAt: now },
        { session },
      );
      const lock = await db
        .collection<{ _id: string }>("vc_identity_users")
        .updateOne(
          { _id: userId, status: "active" },
          { $set: { updatedAt: now } },
          { session },
        );
      if (!lock.matchedCount) throw new Error("Identity changed.");
      const member = createStaffMember({
        id: `staff-${userId}`,
        userId,
        status: "active",
        roles: ["platform_owner"],
        createdAt: now,
        updatedAt: now,
      });
      await staff.insertStaffMember(member);
      await appendAuditRecord(
        {
          actorId: userId,
          actorKind: "system",
          action: "staff.owner.bootstrapped",
          resourceType: "staff_member",
          resourceId: member.id,
          outcome: "success",
          reason: `Initial owner authorization ${authorization}`,
        },
        {
          repository: new AuditRecordMongoRepository(
            db,
            new Sha256AuditIntegrityVerifier(),
            session,
          ),
          now: () => now,
        },
      );
      return true;
    }),
  );
}
