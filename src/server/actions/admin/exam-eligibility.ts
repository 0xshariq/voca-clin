"use server";
import { z } from "zod";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { EntitlementGrantMongoRepository } from "@/server/modules/commercial/infrastructure/persistence/mongodb/entitlement-grant-mongo-repository";
import type { Eligibility, Version } from "@/server/modules/examinations";
import { UserMongoRepository } from "@/server/modules/identity-access/infrastructure/persistence/mongodb/user-mongo-repository";
import {
  ApprovalMongoRepository,
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
  StaffMongoRepository,
} from "@/server/modules/platform-operations";
import { requireStaffCapability, runAdminAction } from "./action-helpers";

const identifier = z.string().trim().min(1).max(128);
const input = z.object({
  learner: identifier,
  examId: identifier,
  version: identifier,
  operation: z.enum(["issue", "revoke"]),
});

export async function manageExamEligibility(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const actor = await requireStaffCapability("pilot.request", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const db = runtime.database;
      await runtime.withAuditTransaction(async (session, audit) => {
        const approvals = new ApprovalMongoRepository(db, session);
        const deps = {
          ...runtime.approvalDeps,
          approvals,
          staff: new StaffMongoRepository(db, session),
        };
        const id = String(form.get("requestId") ?? "");
        const request = id ? await approvals.findById(id) : null;
        if (id && request?.requesterUserId !== actor.actorUserId)
          throw new Error("Unavailable");
        const payload = input.parse(
          request?.payload ?? Object.fromEntries(form),
        );
        const { learner, examId, version, operation } = payload;
        const target = {
          actionType: "exam_eligibility" as const,
          targetType: "examination",
          targetId: examId,
          targetVersion: version,
          scope: learner,
          payload,
        };
        const reason = z
          .string()
          .trim()
          .min(1)
          .max(500)
          .parse(request?.reason ?? form.get("reason"));
        const now = new Date();
        const records = db.collection<Eligibility>("examination_eligibility");
        const filter = {
          learner,
          examId,
          version,
          provenance: { $not: /^assignment:/ },
          revokedAt: null,
          startsAt: { $lte: now },
          endsAt: { $gt: now },
        };
        const current = await records.findOne(filter, { session });
        if (id)
          await db
            .collection<{ _id: string }>("vc_resource_capacity")
            .updateOne(
              {
                _id: JSON.stringify(["eligibility", learner, examId, version]),
              },
              { $inc: { revision: 1 } },
              { upsert: true, session },
            );
        if (
          actor.actorUserId === learner ||
          (operation === "issue" ? !!current : !current)
        )
          throw new Error("Unavailable");
        if (operation === "issue") {
          const exam = await db
            .collection<Version>("examination_versions")
            .findOne(
              {
                id: examId,
                version,
                "owner.kind": "platform",
                "definition.visibility": "eligible_platform",
              },
              { session },
            );
          const user = await new UserMongoRepository(db, session).findById(
            learner,
          );
          const grants = await new EntitlementGrantMongoRepository(
            db,
          ).findCurrentForUser({ userId: learner, at: now });
          if (
            !exam ||
            user?.status !== "active" ||
            !grants.some(
              (g) =>
                g.source.kind === "personal" &&
                g.source.userId === learner &&
                g.capabilities.includes("examinations"),
            ) ||
            !(await (await assessmentPolicy(db)).publish(exam))
          )
            throw new Error("Unavailable");
        }
        if (!request) {
          const created = await requestApproval(
            {
              ...target,
              reason,
              summary:
                operation === "issue"
                  ? "Issue individual examination eligibility"
                  : "Revoke individual examination eligibility",
              requesterUserId: actor.actorUserId,
              subjectUserIds: [learner],
            },
            deps,
          );
          await audit({
            actorId: actor.actorUserId,
            actorKind: "user",
            action: "examination.eligibility.requested",
            resourceType: "approval_request",
            resourceId: created.id,
            outcome: "success",
            reason,
          });
          return;
        }
        const approved = await requireApprovedExecution(
          {
            ...target,
            approvalRequestId: id,
            executorUserId: actor.actorUserId,
          },
          deps,
        );
        if (operation === "issue") {
          await records.insertOne(
            {
              id,
              learner,
              examId,
              version,
              issuedBy: actor.actorUserId,
              issuedAt: now,
              provenance: id,
              startsAt: now,
              endsAt: new Date(+now + 30 * 86400000),
              revokedAt: null,
            },
            { session },
          );
        } else {
          const result = await records.updateMany(
            filter,
            { $set: { revokedAt: now, actor: actor.actorUserId, reason } },
            { session },
          );
          if (!result.modifiedCount) throw new Error("Unavailable");
        }
        await markApprovalExecutedRecord(
          approved,
          { executedByUserId: actor.actorUserId },
          deps,
        );
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: `examination.eligibility.${operation}`,
          resourceType: "approval_request",
          resourceId: id,
          outcome: "success",
          reason,
        });
      });
      return "Examination eligibility request updated.";
    },
  });
}
