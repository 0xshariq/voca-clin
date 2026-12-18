import { describe, expect, it } from "vitest";
import { evaluateActivityResponse } from "@/server/modules/learning/domain/activity/activity-evaluation";
import { createLearningActivity } from "@/server/modules/learning/domain/activity/learning-activity";

describe("deterministic activity feedback", () => {
  it("reports multi-part correctness without exposing answer keys", () => {
    const activity = createLearningActivity({
      content: {
        schemaVersion: 1,
        id: "activity-1",
        version: 1,
        type: "multiple_choice",
        title: "Choose the phrases",
        skills: ["reading"],
        payload: {
          prompt: "Select the appropriate phrases.",
          options: [
            { id: "a", text: "First" },
            { id: "b", text: "Second" },
            { id: "c", text: "Third" },
          ],
        },
      },
      evaluation: {
        schemaVersion: 1,
        activityId: "activity-1",
        activityVersion: 1,
        type: "multiple_choice",
        answerKey: {
          correctOptionIds: ["a", "c"],
          explanation: "Review the phrases.",
        },
      },
    });

    const feedback = evaluateActivityResponse(activity, {
      schemaVersion: 1,
      type: "multiple_choice",
      selectedOptionIds: ["a", "b"],
    });

    expect(feedback).toEqual({
      activityId: "activity-1",
      activityVersion: 1,
      activityType: "multiple_choice",
      parts: [
        { partId: "a", correct: true },
        { partId: "b", correct: false },
        { partId: "c", correct: false },
      ],
      explanation: "Review the phrases.",
    });
    expect(feedback).not.toHaveProperty("answerKey");
  });

  it("uses the approved text normalization for blank answers", () => {
    const activity = createLearningActivity({
      content: {
        schemaVersion: 1,
        id: "activity-2",
        version: 1,
        type: "fill_in_the_blank",
        title: "Complete the phrase",
        skills: ["writing"],
        payload: {
          prompt: [
            { type: "text", text: "Please " },
            { type: "blank", id: "blank-1" },
            { type: "text", text: " the patient." },
          ],
        },
      },
      evaluation: {
        schemaVersion: 1,
        activityId: "activity-2",
        activityVersion: 1,
        type: "fill_in_the_blank",
        answerKey: {
          blanks: [{ blankId: "blank-1", acceptedAnswers: ["check in"] }],
        },
      },
    });

    const feedback = evaluateActivityResponse(activity, {
      schemaVersion: 1,
      type: "fill_in_the_blank",
      answers: [{ blankId: "blank-1", response: "  CHECK   IN  " }],
    });

    expect(feedback?.parts).toEqual([{ partId: "blank-1", correct: true }]);
  });

  it("does not automatically grade extended responses or speaking practice", () => {
    const extendedResponse = createLearningActivity({
      content: {
        schemaVersion: 1,
        id: "activity-3",
        version: 1,
        type: "extended_response",
        title: "Explain your response",
        skills: ["writing"],
        payload: { prompt: "Explain your approach." },
      },
      evaluation: {
        schemaVersion: 1,
        activityId: "activity-3",
        activityVersion: 1,
        type: "extended_response",
        answerKey: { rubric: ["Clarity"] },
      },
    });

    expect(
      evaluateActivityResponse(extendedResponse, {
        schemaVersion: 1,
        type: "extended_response",
        text: "A response.",
      }),
    ).toBeNull();
  });

  it("rejects a response with a different activity type", () => {
    const activity = createLearningActivity({
      content: {
        schemaVersion: 1,
        id: "activity-4",
        version: 1,
        type: "true_false",
        title: "Check the statement",
        skills: ["reading"],
        payload: { statement: "This is a statement." },
      },
      evaluation: {
        schemaVersion: 1,
        activityId: "activity-4",
        activityVersion: 1,
        type: "true_false",
        answerKey: { expectedAnswer: true },
      },
    });

    expect(() =>
      evaluateActivityResponse(activity, {
        schemaVersion: 1,
        type: "single_choice",
        selectedOptionId: "a",
      }),
    ).toThrow("Activity response type must match the activity content.");
  });
});
