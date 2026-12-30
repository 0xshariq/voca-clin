"use server";
import { z } from "zod";
import { assessmentPolicy } from "@/server/application/composition/examinations";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { engine, examStore } from "@/server/modules/examinations";
import type { Replacement } from "@/server/modules/examinations/infrastructure/persistence/mongodb/examinations";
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
export async function replaceAttempt(form: FormData) {
  await runAdminAction({
    returnTo: "/admin/approvals",
    run: async () => {
      const actor = await requireStaffCapability("examinations.governance", {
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
        const attemptId = identifier.parse(
          request?.targetId ?? form.get("attempt"),
        );
        const evidence = identifier.parse(
          request?.payload.evidence ?? form.get("evidence"),
        );
        const reason = z
          .string()
          .trim()
          .min(1)
          .max(500)
          .parse(request?.reason ?? form.get("reason"));
        const original = await db.collection("examination_attempts").findOne(
          { id: attemptId },
          {
            session,
            projection: {
              learner: 1,
              examId: 1,
              version: 1,
              context: 1,
              assignmentId: 1,
              status: 1,
              revision: 1,
            },
          },
        );
        if (
          !original ||
          original.status === "active" ||
          original.learner === actor.actorUserId ||
          (
            await new UserMongoRepository(db, session).findById(
              original.learner,
            )
          )?.status !== "active"
        )
          throw new Error("Unavailable");
        const { learner, examId, version, context } = original;
        const incident = await db
          .collection("vc_platform_incidents")
          .findOne(
            { id: evidence, status: "resolved", linkedRecordIds: attemptId },
            { session },
          );
        const appeal = await db.collection("vc_trust_safety_appeals").findOne(
          {
            id: evidence,
            status: "decided",
            outcome: "overturned",
            authenticatedAppellantId: learner,
          },
          { session },
        );
        const decision =
          appeal &&
          (await db.collection("vc_trust_safety_decisions").findOne(
            {
              id: appeal.decisionId,
              operation: "examination_attempt_invalidation",
              subjectReference: attemptId,
            },
            { session },
          ));
        if (!incident && !decision)
          throw new Error("Verified evidence required.");
        const store = examStore(db, session);
        const exam = await store.get(examId);
        if (!exam || exam.active !== version || exam.retired)
          throw new Error("Exam unavailable.");
        const policy = await assessmentPolicy(db);
        const current = await engine(store, learner, policy).authorized(
          exam,
          version,
        );
        const assignmentId = original.assignmentId ?? null;
        if (context.startsWith("institution:")) {
          const caps = await policy.institutional?.({
            version: current,
            user: learner,
            exam,
            at: Date.now(),
          });
          if (
            !caps ||
            context !== `institution:${caps.organizationId}` ||
            caps.assignmentId !== assignmentId
          )
            throw new Error("Assignment unavailable.");
        } else if (
          context !== `${exam.owner.kind}:${exam.owner.id}` ||
          (exam.owner.kind === "platform" &&
            !(await policy.eligible(current, learner)))
        )
          throw new Error("Unavailable");
        const target = {
          actionType: "attempt_replacement" as const,
          targetType: "examination_attempt",
          targetId: attemptId,
          targetVersion: String(original.revision),
          scope: context,
          payload: {
            learner,
            examId,
            version,
            context,
            assignmentId,
            evidence,
          },
        };
        const replacements = db.collection<Replacement>(
          "examination_replacements",
        );
        if (await replacements.findOne({ _id: attemptId }, { session }))
          throw new Error("Replacement already authorized.");
        if (request) {
          const approved = await requireApprovedExecution(
            {
              ...target,
              approvalRequestId: id,
              executorUserId: actor.actorUserId,
            },
            deps,
          );
          await replacements.insertOne(
            {
              _id: attemptId,
              ...target.payload,
              approvalId: id,
              replacementId: null,
            },
            { session },
          );
          if (decision && appeal) {
            const applied = await db
              .collection("vc_trust_safety_appeals")
              .updateOne(
                {
                  id: appeal.id,
                  revision: appeal.revision,
                  remediationStatus: "pending",
                },
                {
                  $set: { remediationStatus: "applied", remedyApprovalId: id },
                  $inc: { revision: 1 },
                },
                { session },
              );
            if (!applied.modifiedCount) throw new Error("Appeal changed.");
          }
          await markApprovalExecutedRecord(
            approved,
            { executedByUserId: actor.actorUserId },
            deps,
          );
        } else {
          await requestApproval(
            {
              ...target,
              reason,
              summary: "Authorize one replacement attempt",
              requesterUserId: actor.actorUserId,
              subjectUserIds: [learner],
            },
            deps,
          );
        }
        await audit({
          actorId: actor.actorUserId,
          actorKind: "user",
          action: request
            ? "examination.replacement.approved"
            : "examination.replacement.requested",
          resourceType: "examination_attempt",
          resourceId: attemptId,
          outcome: "success",
          reason,
        });
      });
      return "Replacement request updated.";
    },
  });
}
