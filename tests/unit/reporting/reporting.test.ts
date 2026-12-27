import { describe, expect, it, vi } from "vitest";
import type {
  InstitutionReportSource,
  LearnerReportSource,
  PlatformAnalyticsAccess,
  PlatformMetricsSource,
} from "@/server/modules/reporting";
import {
  assertReportOperationPermitted,
  assertReportViewAccess,
  authorizedReportOperations,
  canPerformReportOperation,
  exportAggregatedReport,
  formatCountRatio,
  getCohortReport,
  getGoalLearnerReport,
  getInstitutionLearnerReport,
  getLearnerProgressReport,
  getPlatformMetrics,
  getReportDefinition,
  metricDefinition,
  ReportAccessDeniedError,
  ReportOperationNotPermittedError,
  reportAccessMatrix,
  reportMetricCatalogueVersion,
  reportMetricDefinitions,
  reportOperations,
} from "@/server/modules/reporting";

const at = new Date("2026-12-27T06:00:00.000Z");

describe("reporting catalogue", () => {
  it("centralizes versioned metric definitions", () => {
    expect(reportMetricCatalogueVersion).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(reportMetricDefinitions.length).toBeGreaterThanOrEqual(20);
    expect(new Set(reportMetricDefinitions.map((entry) => entry.id)).size).toBe(
      reportMetricDefinitions.length,
    );
    expect(metricDefinition("platform.organizations")?.label).toBe(
      "Organizations",
    );
    expect(getReportDefinition("cohort").metrics).toContain(
      "institution.past_due_enrolments",
    );
  });

  it("uses raw counts with explicit numerator/denominator statements", () => {
    expect(formatCountRatio(18, 25)).toBe("18 of 25");
  });
});

describe("report access classification", () => {
  it("allows only view for owner, admin, coordinator and teacher", () => {
    for (const role of ["owner", "admin", "coordinator", "teacher"] as const) {
      expect(reportAccessMatrix[role]).toEqual({
        view: true,
        download: false,
        export: false,
        external_share: false,
      });
    }
    for (const role of ["evaluator", "learner"] as const) {
      expect(reportAccessMatrix[role]).toEqual({
        view: false,
        download: false,
        export: false,
        external_share: false,
      });
    }
    expect(reportOperations).toEqual([
      "view",
      "download",
      "export",
      "external_share",
    ]);
    expect(canPerformReportOperation(["teacher"], "view")).toBe(true);
    expect(canPerformReportOperation(["evaluator"], "view")).toBe(false);
    expect(authorizedReportOperations(["owner"])).toEqual(["view"]);
    expect(authorizedReportOperations(["learner"])).toEqual([]);
  });

  it("fails closed for non-view operations and restricts view access", () => {
    for (const operation of ["download", "export", "external_share"] as const) {
      expect(() =>
        assertReportOperationPermitted(["owner"], operation),
      ).toThrow(ReportOperationNotPermittedError);
    }
    expect(() => assertReportViewAccess(["learner"])).toThrow(
      ReportAccessDeniedError,
    );
  });

  it("rejects export attempts on the server and audits the denial", async () => {
    const audit = { record: vi.fn(async () => undefined) };
    await expect(
      exportAggregatedReport(
        {
          actorUserId: "owner-1",
          organizationId: "org-1",
          actorRoles: ["owner"],
          operation: "export",
          reportKind: "cohort",
        },
        { audit },
      ),
    ).rejects.toBeInstanceOf(ReportOperationNotPermittedError);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ allowed: false, operation: "export" }),
    );
  });
});

function institutionSource(
  overrides: Partial<InstitutionReportSource> = {},
): InstitutionReportSource {
  return {
    listAssignments: vi.fn(async () => [
      {
        id: "assignment-c",
        title: "Course assignment",
        resourceModule: "curriculum" as const,
        resourceId: "course-1",
        versionId: "2",
        resourceTitle: "Course",
        status: "published" as const,
        availableFrom: null,
        dueAt: new Date("2026-12-20T18:29:59.999Z"),
        attemptLimit: null,
        cohortIds: ["cohort-1"],
        learnerUserIds: [],
      },
      {
        id: "assignment-e",
        title: "Exam assignment",
        resourceModule: "examinations" as const,
        resourceId: "exam-1",
        versionId: "version-1",
        resourceTitle: "Examination",
        status: "published" as const,
        availableFrom: null,
        dueAt: null,
        attemptLimit: 2,
        cohortIds: ["cohort-1"],
        learnerUserIds: [],
      },
      {
        id: "assignment-cancelled",
        title: "Cancelled assignment",
        resourceModule: "curriculum" as const,
        resourceId: "course-2",
        versionId: "1",
        resourceTitle: "Other",
        status: "cancelled" as const,
        availableFrom: null,
        dueAt: null,
        attemptLimit: null,
        cohortIds: ["cohort-1"],
        learnerUserIds: [],
      },
    ]),
    listAcceptedLearnerMemberIds: vi.fn(async () => ["learner-1", "learner-2"]),
    getCohortLearnerIds: vi.fn(async ({ cohortId }) =>
      cohortId === "cohort-1" ? ["learner-1", "learner-2"] : null,
    ),
    listCohortSummaries: vi.fn(async () => [
      { id: "cohort-1", name: "Cohort One" },
    ]),
    listInstitutionalEnrolments: vi.fn(async () => [
      {
        enrolmentId: "enrol-1",
        learnerUserId: "learner-1",
        assignmentId: "assignment-c",
        assignmentTitle: "Course assignment",
        curriculumId: "course-1",
        curriculumVersion: 2,
        curriculumTitle: "Course",
        status: "completed" as const,
        enrolledAt: at,
        completedAt: at,
        dueAt: new Date("2026-12-20T18:29:59.999Z"),
        requiredCount: 2,
        completedCount: 2,
      },
      {
        enrolmentId: "enrol-2",
        learnerUserId: "learner-2",
        assignmentId: "assignment-c",
        assignmentTitle: "Course assignment",
        curriculumId: "course-1",
        curriculumVersion: 2,
        curriculumTitle: "Course",
        status: "active" as const,
        enrolledAt: at,
        completedAt: null,
        dueAt: new Date("2026-12-20T18:29:59.999Z"),
        requiredCount: 2,
        completedCount: 1,
      },
      {
        enrolmentId: "enrol-cancelled",
        learnerUserId: "learner-1",
        assignmentId: "assignment-cancelled",
        assignmentTitle: "Cancelled assignment",
        curriculumId: "course-2",
        curriculumVersion: 1,
        curriculumTitle: "Other",
        status: "completed" as const,
        enrolledAt: at,
        completedAt: at,
        dueAt: null,
        requiredCount: 1,
        completedCount: 1,
      },
    ]),
    listInstitutionalAttempts: vi.fn(async () => [
      {
        attemptId: "attempt-1",
        learnerUserId: "learner-1",
        assignmentId: "assignment-e",
        assignmentTitle: "Exam assignment",
        examinationId: "exam-1",
        examinationVersion: "version-1",
        examinationTitle: "Examination",
        status: "submitted" as const,
        startedAt: at,
        submittedAt: at,
        evaluation: {
          status: "released" as const,
          correctItems: 4,
          evaluatedItems: 5,
        },
      },
      {
        attemptId: "attempt-2",
        learnerUserId: "learner-2",
        assignmentId: "assignment-e",
        assignmentTitle: "Exam assignment",
        examinationId: "exam-1",
        examinationVersion: "version-1",
        examinationTitle: "Examination",
        status: "expired" as const,
        startedAt: at,
        submittedAt: at,
        evaluation: {
          status: "pending" as const,
          correctItems: null,
          evaluatedItems: null,
        },
      },
      {
        attemptId: "attempt-3",
        learnerUserId: "learner-2",
        assignmentId: "assignment-e",
        assignmentTitle: "Exam assignment",
        examinationId: "exam-1",
        examinationVersion: "version-1",
        examinationTitle: "Examination",
        status: "frozen" as const,
        startedAt: at,
        submittedAt: null,
        evaluation: null,
      },
    ]),
    getCohortName: vi.fn(async ({ cohortId }) =>
      cohortId === "cohort-1" ? "Cohort One" : null,
    ),
    getLearnerDirectoryNames: vi.fn(async () => ({})),
    ...overrides,
  };
}

describe("institution reports", () => {
  it("returns raw cohort counts and keeps cancelled assignments distinguishable", async () => {
    const result = await getCohortReport(
      {
        organizationId: "org-1",
        actorRoles: ["teacher"],
        cohortId: "cohort-1",
      },
      { source: institutionSource(), now: () => at },
    );
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.cohort).toMatchObject({
      acceptedMembers: 2,
      assignedLearners: 2,
      enrolledLearners: 2,
      completedEnrolments: 1,
      inProgressEnrolments: 0,
      pastDueEnrolments: 1,
      submittedAttempts: 2,
      deadlineSubmittedAttempts: 1,
      frozenAttempts: 1,
      pendingEvaluations: 1,
      releasedEvaluations: 1,
    });
    expect(result.ratios["institution.completed_enrolments"]).toBe("1 of 2");
    // The cancelled assignment enrolment is excluded from active cohort counts.
    expect(result.assignments.map((entry) => entry.status)).toContain(
      "cancelled",
    );
  });

  it("hides cross-tenant cohorts without disclosing their existence", async () => {
    const result = await getCohortReport(
      {
        organizationId: "org-1",
        actorRoles: ["owner"],
        cohortId: "cohort-other",
      },
      { source: institutionSource(), now: () => at },
    );
    expect(result).toEqual({ status: "unavailable" });
  });

  it("denies reports to evaluators and learners", async () => {
    for (const role of ["evaluator", "learner"] as const) {
      const result = await getInstitutionLearnerReport(
        { organizationId: "org-1", actorRoles: [role] },
        { source: institutionSource(), now: () => at },
      );
      expect(result).toEqual({ status: "denied" });
    }
  });

  it("limits the institution learner report to active members and released results only", async () => {
    const result = await getInstitutionLearnerReport(
      { organizationId: "org-1", actorRoles: ["coordinator"] },
      { source: institutionSource(), now: () => at },
    );
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.learners).toHaveLength(2);
    const first = result.learners[0];
    expect(first.attempts[0]).toMatchObject({
      evaluationStatus: "released",
      correctItems: 4,
      evaluatedItems: 5,
    });
    expect(first.attempts[0]).not.toHaveProperty("answers");
    const second = result.learners[1];
    expect(second.attempts[0]).toMatchObject({
      evaluationStatus: "pending",
      correctItems: null,
      evaluatedItems: null,
    });
  });

  it("filters by cohort and learner within the authorized organization", async () => {
    const filtered = await getInstitutionLearnerReport(
      {
        organizationId: "org-1",
        actorRoles: ["teacher"],
        cohortId: "cohort-1",
        learnerId: "learner-2",
      },
      { source: institutionSource(), now: () => at },
    );
    expect(filtered.status).toBe("ok");
    if (filtered.status !== "ok") return;
    expect(filtered.learners.map((entry) => entry.learnerUserId)).toEqual([
      "learner-2",
    ]);
    const foreignLearner = await getInstitutionLearnerReport(
      {
        organizationId: "org-1",
        actorRoles: ["teacher"],
        learnerId: "learner-other",
      },
      { source: institutionSource(), now: () => at },
    );
    expect(foreignLearner).toEqual({ status: "unavailable" });
  });
});

describe("learner reports", () => {
  const learnerSource: LearnerReportSource = {
    listEnrolments: vi.fn(async () => [
      {
        enrolmentId: "enrol-personal",
        curriculumId: "course-1",
        curriculumVersion: 1,
        curriculumTitle: "Personal course",
        context: "personal" as const,
        organizationId: null,
        organizationName: null,
        assignmentId: null,
        assignmentTitle: null,
        dueAt: null,
        status: "active" as const,
        enrolledAt: at,
        completedAt: null,
        requiredCount: 2,
        completedCount: 1,
      },
      {
        enrolmentId: "enrol-institution",
        curriculumId: "course-1",
        curriculumVersion: 1,
        curriculumTitle: "Assigned course",
        context: "institution" as const,
        organizationId: "org-1",
        organizationName: "Tenant A",
        assignmentId: "assignment-1",
        assignmentTitle: "Term assignment",
        dueAt: at,
        status: "completed" as const,
        enrolledAt: at,
        completedAt: at,
        requiredCount: 2,
        completedCount: 2,
      },
    ]),
    listAttempts: vi.fn(async () => [
      {
        attemptId: "attempt-1",
        examinationId: "exam-1",
        examinationTitle: "Exam",
        examinationVersion: "v1",
        context: "institution" as const,
        organizationName: "Tenant A",
        assignmentId: "assignment-1",
        status: "submitted" as const,
        startedAt: at,
        submittedAt: at,
        evaluation: {
          status: "released" as const,
          correctItems: 3,
          evaluatedItems: 4,
        },
      },
    ]),
    listCompletionRecords: vi.fn(async () => [
      {
        credentialId: "credential-1",
        displayTitle: "Completion: Personal course",
        status: "active",
        issuedAt: at,
      },
    ]),
    listGoals: vi.fn(async () => [{ id: "goal-1", title: "Goal" }]),
    getGoalScope: vi.fn(async ({ goalId }) =>
      goalId === "goal-1"
        ? {
            goal: { id: "goal-1", title: "Goal" },
            linkedEnrolmentIds: ["enrol-personal"],
            evidence: [
              {
                id: "evidence-1",
                label: "reading",
                evidenceType: "participation",
                occurredAt: at,
              },
            ],
          }
        : null,
    ),
  };

  it("includes both personal and institutional history for the learner's own report", async () => {
    const report = await getLearnerProgressReport(
      { learnerUserId: "learner-1" },
      { source: learnerSource, now: () => at },
    );
    expect(report.enrolments).toHaveLength(2);
    expect(report.summary).toMatchObject({
      totalEnrolments: 2,
      activeEnrolments: 1,
      completedEnrolments: 1,
      requiredActivitiesCompleted: 3,
      requiredActivitiesTotal: 4,
    });
    expect(report.completionRecords).toHaveLength(1);
  });

  it("filters the goal-specific report to the owning learner's linked records", async () => {
    const report = await getGoalLearnerReport(
      { learnerUserId: "learner-1", goalId: "goal-1" },
      { source: learnerSource, now: () => at },
    );
    expect(report?.enrolments.map((entry) => entry.enrolmentId)).toEqual([
      "enrol-personal",
    ]);
    expect(report?.evidence).toHaveLength(1);
    const foreign = await getGoalLearnerReport(
      { learnerUserId: "learner-1", goalId: "goal-other" },
      { source: learnerSource, now: () => at },
    );
    expect(foreign).toBeNull();
  });
});

describe("platform metrics", () => {
  const source: PlatformMetricsSource = {
    getPlatformMetrics: vi.fn(async () => ({
      organizations: 3,
      acceptedMemberships: 12,
      cohorts: 4,
      assignments: 5,
      institutionalEnrolments: 9,
      institutionalCompletions: 2,
      examinationAttempts: 7,
      vocaclinCredentialsIssued: 1,
    })),
  };
  const denyAll: PlatformAnalyticsAccess = {
    authorize: vi.fn(async () => ({
      allowed: false,
      reason:
        "Platform staff analytics access is not authorized in this release.",
    })),
  };

  it("denies production access by default and returns only global aggregate counts", async () => {
    const denied = await getPlatformMetrics(
      { actorUserId: "staff-1" },
      { source, access: denyAll, now: () => at },
    );
    expect(denied.status).toBe("denied");
    expect(source.getPlatformMetrics).not.toHaveBeenCalled();

    const allowed = await getPlatformMetrics(
      { actorUserId: "staff-1" },
      {
        source,
        access: { authorize: async () => ({ allowed: true, reason: "test" }) },
        now: () => at,
      },
    );
    expect(allowed.status).toBe("ok");
    if (allowed.status !== "ok") return;
    expect(Object.keys(allowed.metrics).sort()).toEqual(
      [
        "platform.accepted_memberships",
        "platform.assignments",
        "platform.cohorts",
        "platform.credentials_issued",
        "platform.examination_attempts",
        "platform.institutional_completions",
        "platform.institutional_enrolments",
        "platform.organizations",
      ].sort(),
    );
  });
});
