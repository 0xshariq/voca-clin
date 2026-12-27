"use server";

import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { getReportingRuntime } from "@/server/application/composition/reporting";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";

/**
 * Release 1 reporting is view-only. Any download, export or sharing request is
 * rejected server-side and audited; no artifact or link is ever produced.
 */
export async function reportExportAttemptAction(
  formData: FormData,
): Promise<never> {
  const organizationId = formData.get("organizationId");
  const operation = formData.get("operation");
  const reportKind = formData.get("reportKind");
  if (
    typeof organizationId !== "string" ||
    !organizationId.trim() ||
    typeof operation !== "string" ||
    !["download", "export", "external_share"].includes(operation) ||
    typeof reportKind !== "string"
  )
    redirect("/institution/reports?error=invalid");
  const location = `/institution/reports?organizationId=${encodeURIComponent(organizationId)}`;
  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (!membership) redirect("/institution?error=forbidden");
  const reporting = await getReportingRuntime();
  try {
    await reporting.exportAggregatedReport({
      actorUserId: actor.userId,
      organizationId,
      actorRoles: membership.roles,
      operation: operation as "download" | "export" | "external_share",
      reportKind: reportKind as Parameters<
        typeof reporting.exportAggregatedReport
      >[0]["reportKind"],
    });
  } catch {
    redirect(`${location}&error=restricted-export`);
  }
  redirect(`${location}&error=restricted-export`);
}
