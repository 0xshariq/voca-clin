import type { OrganizationRole } from "@/server/modules/organizations";
import {
  assertReportOperationPermitted,
  type ReportOperation,
  ReportOperationNotPermittedError,
} from "../../domain/report-access/report-access-classification";
import type { ReportKind } from "../../domain/report-definition/metric-definition";

export type RestrictedReportOperation = Exclude<ReportOperation, "view">;

export type ReportExportAuditRecorder = Readonly<{
  record(input: {
    actorUserId: string;
    organizationId: string;
    operation: RestrictedReportOperation;
    reportKind: ReportKind;
    allowed: boolean;
  }): Promise<void>;
}>;

/**
 * Release 1 reporting is view-only. Download, export and external sharing
 * exist as separate permission classifications, and every attempt fails
 * closed on the server (no files, artifacts or links are produced).
 */
export async function exportAggregatedReport(
  input: Readonly<{
    actorUserId: string;
    organizationId: string;
    actorRoles: readonly OrganizationRole[];
    operation: RestrictedReportOperation;
    reportKind: ReportKind;
    filters?: Readonly<Record<string, string | undefined>>;
  }>,
  dependencies: Readonly<{ audit?: ReportExportAuditRecorder }>,
): Promise<never> {
  let permitted = false;
  try {
    assertReportOperationPermitted(input.actorRoles, input.operation);
    permitted = true;
  } catch (error) {
    if (!(error instanceof ReportOperationNotPermittedError)) throw error;
  }
  try {
    await dependencies.audit?.record({
      actorUserId: input.actorUserId,
      organizationId: input.organizationId,
      operation: input.operation,
      reportKind: input.reportKind,
      allowed: permitted,
    });
  } catch {
    // Audit failures never make an export succeed.
  }
  throw new ReportOperationNotPermittedError(input.operation);
}
