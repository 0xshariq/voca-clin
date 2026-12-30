import "server-only";
import { randomUUID } from "node:crypto";
import { type ClientSession, type Db, ObjectId } from "mongodb";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import { provisionSponsorship } from "@/server/modules/commercial/infrastructure/persistence/mongodb/pilot-grants";

export type ParticipationJob = {
  _id: string;
  organizationId: string;
  userId: string;
  actorId: string;
  dueAt: Date;
  state: "pending" | "running" | "dead";
  failures: number;
  leaseUntil?: Date;
  token?: string;
};

export async function enqueueParticipation(
  db: Db,
  session: ClientSession,
  input: {
    organizationId: string;
    userId: string;
    actorId: string;
    at: Date;
    action: string;
    resourceId: string;
    learner?: boolean;
  },
) {
  const { organizationId, userId, actorId, action, resourceId, at, learner } =
    input;
  if (learner !== undefined) {
    const grants = db.collection("entitlement_grants");
    const filter = {
      subjectUserId: userId,
      "source.kind": "organization",
      "source.organizationId": organizationId,
      revokedAt: null,
    };
    if (!learner) {
      await grants.updateMany(filter, { $set: { revokedAt: at } }, { session });
      await db
        .collection("examination_eligibility")
        .updateMany(
          { learner: userId, organizationId, revokedAt: null },
          { $set: { revokedAt: at, reason: "Membership access ended." } },
          { session },
        );
    } else {
      const org = await db
        .collection("organizations")
        .findOne(
          { _id: new ObjectId(organizationId), status: "active" },
          { session, projection: { sponsorship: 1 } },
        );
      const sponsorship = org?.sponsorship;
      if (
        sponsorship?.endsAt > at &&
        !(await grants.findOne(
          {
            ...filter,
            approvalRequestId: sponsorship.approvalId,
            endsAt: { $gt: at },
          },
          { session },
        ))
      )
        await provisionSponsorship(db, session, {
          userId,
          organizationId,
          approvalId: sponsorship.approvalId,
          endsAt: sponsorship.endsAt,
          at,
          issuanceId: randomUUID(),
        });
    }
  }
  await queueParticipation(db, session, {
    organizationId,
    userId,
    actorId,
    at,
  });
  await appendAuditRecord(
    {
      actorKind: "user",
      actorId,
      action,
      resourceId,
      resourceType: "organization-membership",
      outcome: "success",
      reason: `Institution ${organizationId} learner ${userId}`,
    },
    {
      repository: new AuditRecordMongoRepository(
        db,
        new Sha256AuditIntegrityVerifier(),
        session,
      ),
    },
  );
}

export async function recoverParticipation(
  db: Db,
  run: (job: ParticipationJob) => Promise<{ failed: number }>,
  at = new Date(),
) {
  const jobs = db.collection<ParticipationJob>("vc_participation_jobs");
  for (let index = 0; index < 50; index++) {
    const token = randomUUID();
    const job = await jobs.findOneAndUpdate(
      {
        dueAt: { $lte: at },
        $or: [
          { state: "pending" },
          { state: "running", leaseUntil: { $lte: at } },
        ],
      },
      { $set: { state: "running", token, leaseUntil: new Date(+at + 60000) } },
      { sort: { dueAt: 1 }, returnDocument: "after" },
    );
    if (!job) break;
    try {
      const summary = await run(job);
      if (summary.failed) throw new Error("Partial reconciliation.");
      await jobs.deleteOne({ _id: job._id, token });
    } catch {
      const failures = job.failures + 1;
      await jobs.updateOne(
        { _id: job._id, token },
        {
          $set: {
            state: failures >= 5 ? "dead" : "pending",
            failures,
            dueAt: new Date(
              +at +
                ([30000, 120000, 600000, 1800000][failures - 1] ?? 0) *
                  (1 + Math.random() * 0.2),
            ),
          },
          $unset: { leaseUntil: "", token: "" },
        },
      );
    }
  }
}

export async function queueParticipation(
  db: Db,
  session: ClientSession,
  input: { organizationId: string; userId: string; actorId: string; at: Date },
) {
  const { organizationId, userId, actorId, at } = input;
  await db.collection<ParticipationJob>("vc_participation_jobs").replaceOne(
    { _id: JSON.stringify([organizationId, userId]) },
    {
      organizationId,
      userId,
      actorId,
      dueAt: at,
      state: "pending",
      failures: 0,
    },
    { session, upsert: true },
  );
}
export async function queueInstitution(
  db: Db,
  session: ClientSession,
  organizationId: string,
  actorId: string,
  at: Date,
) {
  const learners = await db
    .collection<{ userId: string }>("organization_memberships")
    .find(
      { organizationId, status: "active", roles: "learner" },
      { session, projection: { userId: 1 } },
    )
    .toArray();
  for (const { userId } of learners)
    await queueParticipation(db, session, {
      organizationId,
      userId,
      actorId,
      at,
    });
}
