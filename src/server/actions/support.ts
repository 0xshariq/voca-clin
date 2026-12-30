"use server";
import { redirect } from "next/navigation";
import { getPlatformOperationsRuntime } from "@/server/application/composition/platform-operations";
import { supportContext } from "@/server/application/composition/support";
import { limitRequest } from "@/server/application/request-limits";
import {
  fileTrustSafetyAppeal,
  submitTrustSafetyReport,
  TrustSafetyMongoRepository,
  trustSafetyReportCategories,
} from "@/server/modules/trust-safety";

export async function submitSupportAction(form: FormData) {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const appeal = field("action") === "appeal";
  const restricted = appeal && field("restricted") === "true";
  const actor = await supportContext(field("organizationId"), restricted);
  const base = restricted
    ? "/account/appeals"
    : actor.organizationId
      ? "/institution/support"
      : "/learn/support";
  const path = restricted ? base : base + (appeal ? "/appeals" : "/reports");
  const query = new URLSearchParams();
  if (actor.organizationId) query.set("organizationId", actor.organizationId);
  const runtime = await getPlatformOperationsRuntime();
  try {
    if (!appeal) await limitRequest("report", actor.userId);
    await runtime.withAuditTransaction(async (session, audit) => {
      const deps = {
        ...runtime.trustSafetyDeps,
        repository: new TrustSafetyMongoRepository(runtime.database, session),
      };
      const subject = actor.organizationId ?? actor.userId;
      if (appeal) {
        if (!actor.canAppeal) throw new Error("Forbidden");
        const item = await fileTrustSafetyAppeal(
          {
            decisionId: field("decisionId"),
            appealReason: field("reason"),
            filedByKind: actor.organizationId
              ? "institution_representative"
              : "learner",
            filedByReference: subject,
            ...(actor.organizationId
              ? { representativeUserId: actor.userId }
              : { authenticatedAppellantId: actor.userId }),
          },
          deps,
        );
        await audit({
          actorId: actor.userId,
          actorKind: "user",
          action: "trust_safety.appeal.filed",
          resourceType: "trust_safety_appeal",
          resourceId: item.id,
          outcome: "success",
          reason: "Appeal filed for independent review.",
        });
      } else {
        const category = trustSafetyReportCategories.find(
          (value) => value === field("category"),
        );
        if (!category || actor.suspended) throw new Error("Invalid report");
        const item = await submitTrustSafetyReport(
          {
            category,
            source: actor.organizationId ? "institution_user" : "learner",
            reporterUserId: actor.userId,
            reporterOrganizationId: actor.organizationId,
            subjectReference: field("subjectReference"),
            summary: field("summary"),
          },
          deps,
        );
        await audit({
          actorId: actor.userId,
          actorKind: "user",
          action: "trust_safety.report.submitted",
          resourceType: "trust_safety_report",
          resourceId: item.id,
          outcome: "success",
          reason: "Report submitted for triage.",
        });
      }
    });
    query.set("result", "saved");
  } catch {
    query.set("result", "error");
  }
  redirect(
    path +
      (query.get("result") === "error" && !appeal ? "/new" : "") +
      "?" +
      query,
  );
}
