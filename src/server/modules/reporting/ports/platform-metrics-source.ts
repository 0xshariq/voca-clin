export type PlatformMetricValues = Readonly<{
  organizations: number;
  acceptedMemberships: number;
  cohorts: number;
  assignments: number;
  institutionalEnrolments: number;
  institutionalCompletions: number;
  examinationAttempts: number;
  vocaclinCredentialsIssued: number;
}>;

export interface PlatformMetricsSource {
  getPlatformMetrics(): Promise<PlatformMetricValues>;
}

export type PlatformAnalyticsOperation = "view_platform_metrics";

export interface PlatformAnalyticsAccess {
  authorize(input: {
    actorUserId: string;
    operation: PlatformAnalyticsOperation;
  }): Promise<Readonly<{ allowed: boolean; reason: string }>>;
}
