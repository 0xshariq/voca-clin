import { z } from "zod";
import {
  difficulty,
  domain,
  id,
  type Material,
  material,
  type QuestionVersion,
  type Reference,
  reference,
} from "../question-bank/question";

const text = z.string().trim().max(5000);
export const settings = z.strictObject({
  evaluationIntent: z.enum(["evaluated", "self_practice"]).optional(),
  durationMinutes: z.int().positive().max(240).nullable(),
  attemptLimit: z.int().positive().max(100).nullable(),
  shuffleQuestions: z.boolean(),
  shuffleOptions: z.boolean(),
  backward: z.boolean(),
  flagging: z.boolean(),
  allowUnanswered: z.boolean(),
  review: z.boolean(),
});
export const group = z.strictObject({
  id,
  material: material.nullable(),
  questions: z.array(reference).min(1).max(200),
});
export const section = z.strictObject({
  id,
  title: text,
  instructions: text,
  shuffle: z.boolean().nullable(),
  groups: z.array(group).min(1).max(20),
});
export const draft = z
  .strictObject({
    title: z.string().trim().min(1).max(160),
    description: text,
    instructions: text,
    domain,
    difficulty,
    purpose: z.enum(["practice", "mock", "formal", "placement"]),
    visibility: z.enum([
      "private",
      "institution_restricted",
      "eligible_platform",
    ]),
    framework: reference.nullable(),
    settings,
    sections: z.array(section).min(1).max(20),
  })
  .refine(
    (value) =>
      value.sections.reduce(
        (count, section) =>
          count +
          section.groups.reduce(
            (total, group) => total + group.questions.length,
            0,
          ),
        0,
      ) <= 200,
    "Use at most 200 questions per examination.",
  );
export type Draft = z.infer<typeof draft>;
export type Settings = Draft["settings"];
export type Item = {
  sectionId: string;
  sectionTitle: string;
  instructions: string;
  groupId: string;
  material: (Material & Reference) | null;
  question: QuestionVersion;
  optionOrder: number[];
};
export const answer = z.array(z.string().max(20000)).max(50);
export type ResponseState = {
  answers: string[][];
  flags: boolean[];
  position: number;
};
export type Delivery = {
  id: string;
  examId: string;
  version: string;
  title: string;
  instructions: string;
  settings: Settings;
  items: Item[];
  revision: number;
  state: ResponseState;
  started: number;
  deadline: number | null;
  submitted: number | null;
  status: "active" | "submitted" | "expired" | "frozen";
  serverNow: number;
};
