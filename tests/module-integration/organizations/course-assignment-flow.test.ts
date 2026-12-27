import { describe, expect, it } from "vitest";
import {
  createDraftAssignmentCommand,
  publishingAudit,
} from "./assignment-flow-fixtures";

describe("course assignment and learner progress flow", () => {
  it("provisions institutional course enrolments idempotently across overlapping cohorts", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Term course",
      kind: "curriculum",
    });
    const first = await flow.publish();
    expect(first.ok).toBe(true);
    expect(flow.enrolmentKeys()).toEqual([
      "assignment-id:learner-1:org-1",
      "assignment-id:learner-2:org-1",
    ]);
    // Publishing again (retry) creates no duplicates and does not consume a new record.
    await flow.publish();
    expect(flow.enrolmentKeys()).toHaveLength(2);
    expect(
      flow.auditRecords().filter((r) => r.action.endsWith("published")),
    ).toHaveLength(1);
  });

  it("provisions eligible learners when they join a targeted cohort and revokes assignment access when they leave", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Cohort course",
      kind: "curriculum",
    });
    await flow.publish();
    expect(flow.enrolmentKeys()).not.toContain("assignment-id:learner-3:org-1");

    flow.addToCohort("learner-3", "cohort-1");
    await flow.reconcileLearner("learner-3", "Learner joined targeted cohort");
    expect(flow.enrolmentKeys()).toContain("assignment-id:learner-3:org-1");

    flow.removeFromCohort("learner-3", "cohort-1");
    await flow.reconcileLearner("learner-3", "Learner left targeted cohort");
    // Curriculum access is evaluated dynamically from targeting; the learner is no longer targeted.
    expect(flow.isTargeted("learner-3")).toBe(false);
    await flow.assertAccessDenied("learner-3");
  });

  it("removing one cohort keeps access when another targeted relationship remains", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Overlapping cohorts",
      kind: "curriculum",
      cohortIds: ["cohort-1", "cohort-2"],
    });
    flow.addToCohort("learner-1", "cohort-2");
    await flow.publish();
    flow.removeFromCohort("learner-1", "cohort-1");
    await flow.reconcileLearner(
      "learner-1",
      "Learner left one targeted cohort",
    );
    expect(flow.isTargeted("learner-1")).toBe(true);
  });

  it("cancelling revokes examination participation and preserves the enrolment record", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Term examination",
      kind: "examinations",
    });
    await flow.publish();
    expect(flow.examParticipation()).toEqual([
      "assignment-id:learner-1",
      "assignment-id:learner-2",
    ]);
    const cancelled = await flow.cancel();
    expect(cancelled.ok).toBe(true);
    expect(flow.examParticipation()).toEqual([]);
    // Cancellation is not a silent delete: the assignment and its history remain readable.
    expect(flow.currentAssignment().status).toBe("cancelled");
    expect(flow.currentAssignment().publishedAt).not.toBeNull();
  });

  it("member removal revokes institutional participation immediately", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Removal flow",
      kind: "curriculum",
    });
    await flow.publish();
    const removed = await flow.removeMember("learner-1");
    expect(removed.ok).toBe(true);
    expect(flow.enrolmentKeys()).not.toContain("assignment-id:learner-1:org-1");
    await flow.assertAccessDenied("learner-1");
  });

  it("denies a public learner from creating or publishing assignments", async () => {
    const flow = await createDraftAssignmentCommand({
      title: "Denied",
      kind: "curriculum",
    });
    const denied = await flow.publishAs(["learner"]);
    expect(denied).toEqual({ ok: false, error: "forbidden" });
    expect(flow.currentAssignment().status).toBe("draft");
  });
});

it("keeps the audit recorder factory available to flow tests", async () => {
  const recorder = publishingAudit();
  await recorder({ action: "probe" });
  expect(recorder).toHaveBeenCalled();
});
