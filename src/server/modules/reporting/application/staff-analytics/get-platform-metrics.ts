import { getReportDefinition } from "../../domain/report-definition/report-definition";
import type {
  PlatformAnalyticsAccess,
  PlatformMetricsSource,
} from "../../ports/platform-metrics-source";

export type PlatformMetricsResult =
  | Readonly<{
      status: "ok";
      definition: ReturnType<typeof getReportDefinition>;
      generatedAt: Date;
      metrics: Readonly<Record<string, number>>;
    }>
  | Readonly<{ status: "denied"; reason: string }>;

/**
 * Backend analytics foundation. Production authorization is provided by an
 * injected deny-by-default policy until the platform staff permission matrix
 * is approved; there is no staff UI or public API in Phase 13.
 */
export async function getPlatformMetrics(
  input: Readonly<{ actorUserId: string }>,
  dependencies: Readonly<{
    source: PlatformMetricsSource;
    access: PlatformAnalyticsAccess;
    now?: () => Date;
  }>,
): Promise<PlatformMetricsResult> {
  const decision = await dependencies.access.authorize({
    actorUserId: input.actorUserId,
    operation: "view_platform_metrics",
  });
  if (!decision.allowed) {
    return Object.freeze({ status: "denied", reason: decision.reason });
  }
  const values = await dependencies.source.getPlatformMetrics();
  return Object.freeze({
    status: "ok",
    definition: getReportDefinition("platform"),
    generatedAt: dependencies.now?.() ?? new Date(),
    metrics: Object.freeze({
      "platform.organizations": values.organizations,
      "platform.accepted_memberships": values.acceptedMemberships,
      "platform.cohorts": values.cohorts,
      "platform.assignments": values.assignments,
      "platform.institutional_enrolments": values.institutionalEnrolments,
      "platform.institutional_completions": values.institutionalCompletions,
      "platform.examination_attempts": values.examinationAttempts,
      "platform.credentials_issued": values.vocaclinCredentialsIssued,
    }),
  });
}
