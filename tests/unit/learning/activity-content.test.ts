import { describe, expect, it } from "vitest";
import {
  activityContentSchema,
  activityEvaluationSchema,
} from "@/server/modules/learning/domain/activity/activity-content";
import {
  createLearningActivity,
  getLearnerActivityContent,
  LearningActivityInvariantError,
} from "@/server/modules/learning/domain/activity/learning-activity";

const baseContent = {
  schemaVersion: 1,
  id: "activity-1",
  version: 1,
  title: "Check understanding",
  skills: ["reading"],
};

describe("learning activity content", () => {
  it("accepts each approved activity type with its specific payload", () => {
    const cases = [
      {
        type: "reading",
        payload: {
          blocks: [{ type: "paragraph", text: "Read this passage." }],
        },
      },
      {
        type: "listening",
        payload: {
          audio: { mediaId: "audio-1", version: 1 },
          instructions: "Listen carefully.",
        },
      },
      {
        type: "video",
        payload: {
          video: { mediaId: "video-1", version: 2 },
          instructions: "Watch the clip.",
        },
      },
      {
        type: "single_choice",
        payload: {
          prompt: "Choose one.",
          options: [
            { id: "a", text: "First" },
            { id: "b", text: "Second" },
          ],
        },
      },
      {
        type: "multiple_choice",
        payload: {
          prompt: "Choose all that apply.",
          options: [
            { id: "a", text: "First" },
            { id: "b", text: "Second" },
          ],
        },
      },
      {
        type: "true_false",
        payload: { statement: "This statement is true." },
      },
      {
        type: "fill_in_the_blank",
        payload: {
          prompt: [
            { type: "text", text: "The " },
            { type: "blank", id: "blank-1" },
            { type: "text", text: " is ready." },
          ],
        },
      },
      {
        type: "matching",
        payload: {
          prompt: "Match each phrase.",
          leftItems: [{ id: "left-1", text: "Phrase" }],
          rightItems: [{ id: "right-1", text: "Meaning" }],
        },
      },
      {
        type: "ordering",
        payload: {
          prompt: "Put these steps in order.",
          items: [
            { id: "step-1", text: "First" },
            { id: "step-2", text: "Second" },
          ],
        },
      },
      {
        type: "short_answer",
        payload: { prompt: "Write a short response." },
      },
      {
        type: "extended_response",
        payload: { prompt: "Explain your response." },
      },
      {
        type: "speaking_practice",
        payload: {
          prompt: "Practise saying the phrase aloud.",
          instructions: "Speak clearly.",
        },
      },
    ];

    for (const activity of cases) {
      expect(
        activityContentSchema.safeParse({ ...baseContent, ...activity })
          .success,
      ).toBe(true);
    }
  });

  it("rejects unapproved types, duplicate skills, and provider URLs in media references", () => {
    expect(
      activityContentSchema.safeParse({
        ...baseContent,
        type: "essay_exam",
        payload: {},
      }).success,
    ).toBe(false);
    expect(
      activityContentSchema.safeParse({
        ...baseContent,
        skills: ["reading", "reading"],
        type: "reading",
        payload: { blocks: [{ type: "paragraph", text: "Read." }] },
      }).success,
    ).toBe(false);
    expect(
      activityContentSchema.safeParse({
        ...baseContent,
        type: "listening",
        payload: {
          audio: {
            mediaId: "audio-1",
            version: 1,
            url: "https://example.test/audio.mp3",
          },
          instructions: "Listen.",
        },
      }).success,
    ).toBe(false);
  });

  it("keeps answer keys out of learner-facing activity content", () => {
    const content = {
      ...baseContent,
      type: "single_choice",
      payload: {
        prompt: "Choose one.",
        options: [
          { id: "correct", text: "Correct answer" },
          { id: "incorrect", text: "Incorrect answer" },
        ],
      },
    };
    const evaluation = {
      schemaVersion: 1,
      activityId: "activity-1",
      activityVersion: 1,
      type: "single_choice",
      answerKey: {
        correctOptionId: "correct",
        explanation: "This is the correct choice.",
      },
    };

    expect(activityEvaluationSchema.safeParse(evaluation).success).toBe(true);
    const activity = createLearningActivity({ content, evaluation });
    expect(getLearnerActivityContent(activity)).toEqual(content);
    expect(getLearnerActivityContent(activity)).not.toHaveProperty(
      "evaluation",
    );
  });

  it("requires answer keys to match the exact activity version and learner options", () => {
    const content = {
      ...baseContent,
      type: "single_choice",
      payload: {
        prompt: "Choose one.",
        options: [
          { id: "a", text: "First" },
          { id: "b", text: "Second" },
        ],
      },
    };
    expect(() =>
      createLearningActivity({
        content,
        evaluation: {
          schemaVersion: 1,
          activityId: "activity-1",
          activityVersion: 2,
          type: "single_choice",
          answerKey: { correctOptionId: "a" },
        },
      }),
    ).toThrow(LearningActivityInvariantError);
    expect(() =>
      createLearningActivity({
        content,
        evaluation: {
          schemaVersion: 1,
          activityId: "activity-1",
          activityVersion: 1,
          type: "single_choice",
          answerKey: { correctOptionId: "missing" },
        },
      }),
    ).toThrow(LearningActivityInvariantError);
  });

  it("validates key cardinality for matching and ordering activities", () => {
    expect(() =>
      createLearningActivity({
        content: {
          ...baseContent,
          type: "matching",
          payload: {
            prompt: "Match these.",
            leftItems: [{ id: "left-1", text: "One" }],
            rightItems: [{ id: "right-1", text: "One" }],
          },
        },
        evaluation: {
          schemaVersion: 1,
          activityId: "activity-1",
          activityVersion: 1,
          type: "matching",
          answerKey: { pairs: [{ leftId: "left-1", rightId: "missing" }] },
        },
      }),
    ).toThrow(LearningActivityInvariantError);
    expect(() =>
      createLearningActivity({
        content: {
          ...baseContent,
          type: "ordering",
          payload: {
            prompt: "Order these.",
            items: [
              { id: "one", text: "One" },
              { id: "two", text: "Two" },
            ],
          },
        },
        evaluation: {
          schemaVersion: 1,
          activityId: "activity-1",
          activityVersion: 1,
          type: "ordering",
          answerKey: { orderedItemIds: ["one", "one"] },
        },
      }),
    ).toThrow(LearningActivityInvariantError);
  });

  it("keeps response minimum lengths within the supported maximum", () => {
    for (const type of ["short_answer", "extended_response"] as const) {
      expect(
        activityContentSchema.safeParse({
          ...baseContent,
          type,
          payload: {
            prompt: "Write a response.",
            responseConstraints: { minLength: 50_001 },
          },
        }).success,
      ).toBe(false);
    }
    expect(
      activityContentSchema.safeParse({
        ...baseContent,
        type: "short_answer",
        payload: {
          prompt: "Write a response.",
          responseConstraints: { minLength: 5, maxLength: 4 },
        },
      }).success,
    ).toBe(false);
  });
});
