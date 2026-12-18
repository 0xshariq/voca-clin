import { describe, expect, it } from "vitest";
import {
  createLearningEnrolment,
  LearningEnrolmentInvariantError,
  withdrawLearningEnrolment,
} from "@/server/modules/learning/domain/enrolment/learning-enrolment";

const at = new Date("2026-12-17T10:00:00.000Z");

function createEnrolment(context: "personal" | "institutional" = "personal") {
  return createLearningEnrolment({
    id: "enrolment-1",
    learnerUserId: "learner-1",
    curriculumId: "curriculum-1",
    curriculumVersion: 3,
    learningGoalId: "goal-1",
    context:
      context === "personal"
        ? { kind: "personal" }
        : {
            kind: "institutional",
            organizationId: "organization-1",
            assignmentId: null,
          },
    at,
  });
}

describe("learning enrolment lifecycle", () => {
  it("preserves immutable curriculum and enrollment context", () => {
    expect(createEnrolment("institutional")).toMatchObject({
      curriculumId: "curriculum-1",
      curriculumVersion: 3,
      learningGoalId: "goal-1",
      context: {
        kind: "institutional",
        organizationId: "organization-1",
        assignmentId: null,
      },
      status: "active",
    });
  });

  it("allows learner withdrawal for personal enrollment and blocks assignment enrollment", () => {
    const withdrawn = withdrawLearningEnrolment(createEnrolment(), {
      actorUserId: "learner-1",
      policy: "personal",
      at,
    });
    expect(withdrawn).toMatchObject({
      status: "withdrawn",
      withdrawnAt: at,
      withdrawnByUserId: "learner-1",
    });

    const assigned = createLearningEnrolment({
      id: "assigned-1",
      learnerUserId: "learner-1",
      curriculumId: "curriculum-1",
      curriculumVersion: 3,
      context: {
        kind: "institutional",
        organizationId: "organization-1",
        assignmentId: "assignment-1",
      },
      at,
    });
    expect(() =>
      withdrawLearningEnrolment(assigned, {
        actorUserId: "learner-1",
        policy: "optional_institutional",
        at,
      }),
    ).toThrow(LearningEnrolmentInvariantError);
  });

  it("rejects institutional withdrawal without explicit optional-enrollment permission", () => {
    const withdrawn = withdrawLearningEnrolment(createEnrolment(), {
      actorUserId: "learner-1",
      policy: "personal",
      at,
    });
    expect(() =>
      withdrawLearningEnrolment(createEnrolment("institutional"), {
        actorUserId: "learner-1",
        policy: "personal",
        at,
      }),
    ).toThrow(LearningEnrolmentInvariantError);
    expect(withdrawn.status).toBe("withdrawn");
  });

  it("rejects withdrawal by a different learner", () => {
    expect(() =>
      withdrawLearningEnrolment(createEnrolment(), {
        actorUserId: "other-learner",
        policy: "personal",
        at,
      }),
    ).toThrow(LearningEnrolmentInvariantError);
  });
});
