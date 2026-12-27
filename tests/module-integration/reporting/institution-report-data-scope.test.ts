import { describe, expect, it, vi } from "vitest";
import {
  getCohortReport,
  getInstitutionLearnerReport,
  getLearnerProgressReport,
  type InstitutionReportSource,
} from "@/server/modules/reporting";

const at = new Date("2026-12-27T06:00:00.000Z");

function scopedSource(): InstitutionReportSource {
  return {
    listAssignments: vi.fn(async () => []),
    listAcceptedLearnerMemberIds: vi.fn(async () => ["member-a"]),
    getCohortLearnerIds: vi.fn(async ({ organizationId, cohortId }) =>
      organizationId === "org-a" && cohortId === "cohort-a"
        ? ["member-a"]
        : null,
    ),
    listCohortSummaries: vi.fn(async () => [
      { id: "cohort-a", name: "Cohort A" },
    ]),
    listInstitutionalEnrolments: vi.fn(async () => [
      {
        enrolmentId: "enrol-a",
        learnerUserId: "member-a",
        assignmentId: "assignment-a",
        assignmentTitle: "Assigned course",
        curriculumId: "course-1",
        curriculumVersion: 1,
        curriculumTitle: "Course",
        status: "active" as const,
        enrolledAt: at,
        completedAt: null,
        dueAt: null,
        requiredCount: 1,
        completedCount: 0,
      },
      {
        enrolmentId: "enrol-foreign",
        learnerUserId: "member-foreign",
        assignmentId: "assignment-x",
        assignmentTitle: "Foreign course",
        curriculumId: "course-2",
        curriculumVersion: 1,
        curriculumTitle: "Foreign",
        status: "completed" as const,
        enrolledAt: at,
        completedAt: at,
        dueAt: null,
        requiredCount: 1,
        completedCount: 1,
      },
    ]),
    listInstitutionalAttempts: vi.fn(async () => []),
    getCohortName: vi.fn(async ({ organizationId, cohortId }) =>
      organizationId === "org-a" && cohortId === "cohort-a" ? "Cohort A" : null,
    ),
    getLearnerDirectoryNames: vi.fn(async () => ({})),
  };
}

describe("institution report data scope", () => {
  it("only includes active learner members of the authorized organization", async () => {
    const result = await getInstitutionLearnerReport(
      { organizationId: "org-a", actorRoles: ["owner"] },
      { source: scopedSource(), now: () => at },
    );
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.learners.map((learner) => learner.learnerUserId)).toEqual([
      "member-a",
    ]);
    const enrolments = result.learners[0].enrolments;
    expect(enrolments.every((row) => row.assignmentId !== "assignment-x")).toBe(
      true,
    );
  });

  it("validates cohort ownership before rendering a cohort report", async () => {
    const source = scopedSource();
    const foreign = await getCohortReport(
      { organizationId: "org-a", actorRoles: ["admin"], cohortId: "cohort-x" },
      { source, now: () => at },
    );
    expect(foreign).toEqual({ status: "unavailable" });
    const scoped = await getInstitutionLearnerReport(
      {
        organizationId: "org-a",
        actorRoles: ["admin"],
        cohortId: "cohort-x",
      },
      { source, now: () => at },
    );
    expect(scoped).toEqual({ status: "unavailable" });
  });

  it("never reads personal learning data for institutional reports", async () => {
    const source = scopedSource();
    await getInstitutionLearnerReport(
      { organizationId: "org-a", actorRoles: ["teacher"] },
      { source, now: () => at },
    );
    // The institutional source has no personal-enrolment or personal-attempt reader.
    expect(source.listInstitutionalEnrolments).toHaveBeenCalledWith("org-a");
    expect(Object.keys(source)).not.toContain("listPersonalEnrolments");
  });

  it("keeps learner-owned reports separate from institutional access", async () => {
    const report = await getLearnerProgressReport(
      { learnerUserId: "member-a" },
      {
        source: {
          listEnrolments: vi.fn(async () => []),
          listAttempts: vi.fn(async () => []),
          listCompletionRecords: vi.fn(async () => []),
          listGoals: vi.fn(async () => []),
          getGoalScope: vi.fn(async () => null),
        },
        now: () => at,
      },
    );
    expect(report.learnerUserId).toBe("member-a");
    expect(report.enrolments).toEqual([]);
  });
});
