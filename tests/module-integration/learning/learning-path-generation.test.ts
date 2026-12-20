import { describe, expect, it } from "vitest";
import { generateLearningPath } from "@/server/modules/learning/application/learning-path/generate-learning-path";
import {
  generateLearningPathRecommendations,
  type LearningPathCandidate,
} from "@/server/modules/learning/domain/learning-path/learning-path-recommendation";

const curriculumId = "curriculum-1";
const root: LearningPathCandidate = {
  id: "activity-root",
  activityId: "activity-root",
  publishedVersionId: "published-root",
  title: "Foundations",
  curriculumId,
  curriculumVersion: 3,
  nodeId: "node-root",
  curriculumOrder: 5,
  prerequisites: [],
  completed: false,
  eligible: true,
};
const next: LearningPathCandidate = {
  ...root,
  id: "activity-next",
  activityId: "activity-next",
  publishedVersionId: "published-next",
  title: "Next activity",
  nodeId: "node-next",
  curriculumOrder: 0,
  prerequisites: ["activity-root"],
};

describe("learning path generation", () => {
  it.each([
    [root, next],
    [next, root],
  ])("keeps the prerequisite explanation when $0.id comes first", async (first, second) => {
    const result = await generateLearningPath(
      { learnerUserId: "learner-1", goalId: "goal-1" },
      {
        goals: {
          async findForLearner() {
            return {
              id: "goal-1",
              status: "active",
              enrollmentIds: ["enrolment-1"],
            };
          },
        },
        candidates: {
          async listForGoal() {
            return {
              candidates: [first, second],
              hasUnavailableLearning: false,
            };
          },
        },
      },
    );

    expect(result.available).toBe(true);
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]).toMatchObject({
      candidate: { id: "activity-root" },
      reason: "required_prerequisite",
      prerequisiteFor: "activity-next",
    });
  });

  it("blocks direct and nested dependents of an ineligible historical completion", () => {
    const final = { ...next, id: "final", prerequisites: [next.id] };
    const completed = { ...root, completed: true };
    expect(
      generateLearningPathRecommendations([
        final,
        next,
        { ...completed, eligible: false },
      ]),
    ).toEqual([]);
    expect(
      generateLearningPathRecommendations([final, next, completed]),
    ).toMatchObject([
      {
        candidate: { id: next.id },
        reason: "required_prerequisite",
        prerequisiteFor: final.id,
      },
    ]);
  });

  it("checks every prerequisite beyond the first hundred", () => {
    const required = Array.from({ length: 101 }, (_, i) => ({
      ...root,
      id: `required-${i}`,
      completed: true,
    }));
    const dependent = {
      ...next,
      prerequisites: required.map((item) => item.id),
    };
    expect(
      generateLearningPathRecommendations([...required, dependent]),
    ).toMatchObject([{ candidate: { id: next.id } }]);
    required[100].eligible = false;
    expect(
      generateLearningPathRecommendations([...required, dependent]),
    ).toEqual([]);
  });

  it("returns unavailable rather than recommending when prerequisites cannot be verified", async () => {
    const result = await generateLearningPath(
      { learnerUserId: "learner-1", goalId: "goal-1" },
      {
        goals: {
          async findForLearner() {
            return {
              id: "goal-1",
              status: "active",
              enrollmentIds: ["enrolment-1"],
            };
          },
        },
        candidates: {
          async listForGoal() {
            return {
              candidates: [{ ...root, prerequisites: ["missing-candidate"] }],
              hasUnavailableLearning: false,
            };
          },
        },
      },
    );

    expect(result).toMatchObject({
      available: false,
      reason: "no_eligible_next_activity",
      recommendations: [],
    });
  });

  it("retains verified recommendations alongside a generic unavailable indication", async () => {
    const result = await generateLearningPath(
      { learnerUserId: "owner", goalId: "goal" },
      {
        goals: {
          async findForLearner() {
            return {
              id: "goal",
              status: "active",
              enrollmentIds: ["verified", "unavailable"],
            };
          },
        },
        candidates: {
          async listForGoal() {
            return { candidates: [root], hasUnavailableLearning: true };
          },
        },
      },
    );
    expect(result).toMatchObject({
      available: true,
      hasUnavailableLearning: true,
      recommendations: [{ candidate: root }],
    });
    expect(JSON.stringify(result)).not.toContain('"unavailable"');
  });

  it("preserves long node IDs and checks ancestors even through completed activities", () => {
    const middle = { ...next, completed: true };
    const last = {
      ...next,
      id: "final",
      nodeId: "long-node".repeat(40),
      prerequisites: [middle.id],
    };
    const path = (ancestors: LearningPathCandidate[]) =>
      generateLearningPathRecommendations([last, middle, ...ancestors]);
    expect(path([])).toEqual([]);
    expect(path([{ ...root, eligible: false, completed: true }])).toEqual([]);
    expect(path([root])).toMatchObject([
      {
        candidate: root,
        reason: "required_prerequisite",
        prerequisiteFor: last.id,
      },
    ]);
    expect(path([{ ...root, completed: true }])).toMatchObject([
      { candidate: last },
    ]);
  });

  it("does not produce paths for paused goals", async () => {
    const result = await generateLearningPath(
      { learnerUserId: "learner-1", goalId: "goal-1" },
      {
        goals: {
          async findForLearner() {
            return {
              id: "goal-1",
              status: "paused",
              enrollmentIds: ["enrolment-1"],
            };
          },
        },
        candidates: {
          async listForGoal() {
            throw new Error("Candidates must not be read for a paused goal.");
          },
        },
      },
    );

    expect(result).toMatchObject({
      available: false,
      reason: "goal_not_active",
      recommendations: [],
    });
  });
});
