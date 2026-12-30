"use server";
import { applyEnforcement } from "@/server/application/composition/enforcement";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { dispatchNotice } from "@/server/application/notifications/events";
import {
  markApprovalExecutedRecord,
  requestApproval,
  requireApprovedExecution,
} from "@/server/modules/platform-operations";
import { TrustSafetyMongoRepository } from "@/server/modules/trust-safety";
import {
  requireStaffCapability,
  runAdminAction,
  safeAdminReturnPath,
} from "./action-helpers";

export async function requestRestoration(form: FormData) {
  await runAdminAction({
    returnTo: safeAdminReturnPath(form, "/admin/approvals"),
    run: async () => {
      const actor = await requireStaffCapability("trust_safety.investigate", {
        sensitive: true,
      });
      const runtime = await getPlatformOperationsRuntime();
      const db = runtime.database;
      const notice = await runtime.withPrivilegedTransaction(
        async (deps, audit, session) => {
          const id = String(form.get("requestId") ?? "");
          const request = id ? await deps.approvals.findById(id) : null;
          const repo = new TrustSafetyMongoRepository(db, session);
          const appeal = await repo.findAppealById(
            request?.targetId ?? String(form.get("appealId")),
          );
          if (
            !appeal ||
            appeal.outcome !== "overturned" ||
            appeal.remediationStatus !== "pending" ||
            (id && request?.requesterUserId !== actor.actorUserId)
          )
            throw new Error("Unavailable.");
          const original = await repo.findDecisionById(appeal.decisionId);
          if (
            !original ||
            original.caseId !== appeal.caseId ||
            !["account_suspension", "organization_suspension"].includes(
              original.operation,
            )
          )
            throw new Error(
              "Use the replacement attempt workflow for exam remedies.",
            );
          const operation: "account_restoration" | "organization_restoration" =
            original.operation === "account_suspension"
              ? "account_restoration"
              : "organization_restoration";
          const subject = original.subjectReference;
          const target = {
            actionType: "appeal_restoration" as const,
            targetType: "trust_safety_appeal",
            targetId: appeal.id,
            targetVersion: String(appeal.revision),
            scope: operation,
            payload: { decisionId: original.id, subject, operation },
          };
          const reason = `Restoration following overturned appeal ${appeal.id}`;
          let notificationId: string | undefined;
          if (request) {
            const approval = await requireApprovedExecution(
              {
                ...target,
                executorUserId: actor.actorUserId,
                approvalRequestId: id,
              },
              deps,
            );
            const later = await db
              .collection("vc_trust_safety_decisions")
              .findOne(
                {
                  subjectReference: subject,
                  operation: original.operation,
                  decidedAt: { $gt: original.decidedAt },
                },
                { session },
              );
            if (later)
              throw new Error("A later restriction requires separate review.");
            const at = new Date();
            const decision = {
              ...original,
              id: crypto.randomUUID(),
              operation,
              decidedByUserId: actor.actorUserId,
              decidedAt: at,
              availableToAffectedPartyAt: at,
              approvalRequestId: id,
              rationale: reason,
              remedy: appeal.id,
            };
            await repo.insertDecision(decision);
            await applyEnforcement(db, session, decision);
            if (
              !(await repo.saveAppeal(
                {
                  ...appeal,
                  remediationStatus: "applied",
                  revision: appeal.revision + 1,
                },
                appeal.revision,
              ))
            )
              throw new Error("Appeal changed.");
            await markApprovalExecutedRecord(
              approval,
              { executedByUserId: actor.actorUserId },
              deps,
            );
          } else {
            const requested = await requestApproval(
              {
                ...target,
                reason,
                summary: "Restore access following appeal",
                requesterUserId: actor.actorUserId,
                subjectUserIds: [
                  ...new Set(
                    [
                      original.decidedByUserId,
                      appeal.decidedByUserId,
                      ...(operation === "account_restoration" ? [subject] : []),
                    ].filter((v): v is string => !!v),
                  ),
                ],
              },
              deps,
            );
            notificationId = requested.id;
          }
          await audit({
            actorId: actor.actorUserId,
            actorKind: "user",
            action: request
              ? "trust_safety.remedy.applied"
              : "trust_safety.remedy.requested",
            resourceType: "trust_safety_appeal",
            resourceId: appeal.id,
            outcome: "success",
            reason,
          });
          return notificationId;
        },
      );
      if (notice) await dispatchNotice("approval", notice);
      return "Appeal restoration updated.";
    },
  });
}
