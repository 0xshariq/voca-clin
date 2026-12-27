import { describe, expect, it, vi } from "vitest";
import {
  getGoalLearnerReport,
  type LearnerReportSource,
} from "@/server/modules/reporting";

const at = new Date("2026-12-27T06:00:00.000Z");

function source(): LearnerReportSource {
  return {
    listEnrolments: vi.fn(async () => [
      {
        enrolmentId: "linked-enrolment",
        curriculumId: "course-1",
        curriculumVersion: 1,
        curriculumTitle: "Linked",
        context: "personal" as const,
        organizationId: null,
        organizationName: null,
        assignmentId: null,
        assignmentTitle: null,
        dueAt: null,
        status: "completed" as const,
        enrolledAt: at,
        completedAt: at,
        requiredCount: 1,
        completedCount: 1,
      },
      {
        enrolmentId: "unlinked-enrolment",
        curriculumId: "course-2",
        curriculumVersion: 1,
        curriculumTitle: "Unlinked",
        context: "personal" as const,
        organizationId: null,
        organizationName: null,
        assignmentId: null,
        assignmentTitle: null,
        dueAt: null,
        status: "active" as const,
        enrolledAt: at,
        completedAt: null,
        requiredCount: 1,
        completedCount: 0,
      },
    ]),
    listAttempts: vi.fn(async () => []),
    listCompletionRecords: vi.fn(async () => []),
    listGoals: vi.fn(async () => [{ id: "goal-1", title: "My goal" }]),
    getGoalScope: vi.fn(async ({ learnerUserId, goalId }) =>
      learnerUserId === "learner-1" && goalId === "goal-1"
        ? {
            goal: { id: "goal-1", title: "My goal" },
            linkedEnrolmentIds: ["linked-enrolment"],
            evidence: [
              {
                id: "evidence-1",
                label: "single choice",
                evidenceType: "performance",
                occurredAt: at,
              },
            ],
          }
        : null,
    ),
  };
}

describe("goal-specific learner report", () => {
  it("consumes goal links from the owning module without adding new standards", async () => {
    const report = await getGoalLearnerReport(
      { learnerUserId: "learner-1", goalId: "goal-1" },
      { source: source(), now: () => at },
    );
    expect(report?.definition.kind).toBe("goal_learner");
    expect(report?.goal).toEqual({ id: "goal-1", title: "My goal" });
    expect(report?.enrolments.map((row) => row.enrolmentId)).toEqual([
      "linked-enrolment",
    ]);
    expect(report?.evidence).toHaveLength(1);
  });

  it("returns nothing for a goal the learner does not own", async () => {
    const report = await getGoalLearnerReport(
      { learnerUserId: "learner-2", goalId: "goal-1" },
      { source: source(), now: () => at },
    );
    expect(report).toBeNull();
  });
});
