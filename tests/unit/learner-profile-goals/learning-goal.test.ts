import { describe, expect, it } from "vitest";
import {
  archiveLearningGoal,
  createLearningGoal,
  pauseLearningGoal,
  resumeLearningGoal,
  updateLearningGoal,
} from "@/server/modules/learner-profile-goals/domain/goals/learning-goal";

const at = new Date("2026-12-19T10:00:00.000Z");
const goal = createLearningGoal({
  id: "01234567-89ab-4cde-8fab-0123456789ab",
  learnerUserId: "learner-1",
  title: "Improve workplace communication",
  at,
});

describe("generic learning goals", () => {
  it("supports revision-checked edits and pause/resume/archive history", () => {
    const edited = updateLearningGoal(goal, {
      title: "Practice clear communication",
      description: "My own learning goal.",
      expectedRevision: 0,
      at,
    });
    const paused = pauseLearningGoal(edited, 1, at);
    const resumed = resumeLearningGoal(paused, 2, at);
    const archived = archiveLearningGoal(resumed, 3, at);

    expect(archived).toMatchObject({
      kind: "generic",
      title: "Practice clear communication",
      status: "archived",
      revision: 4,
    });
    expect(edited.status).toBe("active");
  });

  it("rejects stale edits and does not allow resuming an archived goal", () => {
    expect(() =>
      updateLearningGoal(goal, {
        title: "Stale edit",
        expectedRevision: 1,
        at,
      }),
    ).toThrow("The learning goal has changed.");

    const archived = archiveLearningGoal(goal, 0, at);
    expect(() => resumeLearningGoal(archived, 1, at)).toThrow(
      "Archived or completed goals cannot be changed.",
    );
  });
});
