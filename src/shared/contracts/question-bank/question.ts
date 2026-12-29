import { z } from "zod";
export const id = z.uuid();
export const label = z.string().trim().min(1).max(240);
export const domain = z.enum([
  "general_language",
  "healthcare_language",
  "medical_knowledge",
]);
export const difficulty = z.enum([
  "unspecified",
  "beginner",
  "intermediate",
  "advanced",
]);
export const reference = z.strictObject({ id, version: id });
export const material = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("passage"),
    text: z.string().trim().min(1).max(20000),
  }),
  z.strictObject({
    kind: z.literal("case"),
    text: z.string().trim().min(1).max(20000),
  }),
  z.strictObject({ kind: z.literal("audio"), media: reference }),
]);
const list = (min: number) =>
  z
    .array(z.strictObject({ id, label }))
    .min(min)
    .max(50)
    .refine(
      (items) =>
        new Set(items.map((i) => i.id)).size === items.length &&
        new Set(items.map((i) => i.label)).size === items.length,
      "Use distinct labels.",
    );
export const fields = z
  .discriminatedUnion("type", [
    z.strictObject({ type: z.literal("single_choice"), options: list(2) }),
    z.strictObject({ type: z.literal("multiple_choice"), options: list(2) }),
    z.strictObject({ type: z.literal("true_false") }),
    z.strictObject({ type: z.literal("fill_in_the_blank"), blanks: list(1) }),
    z.strictObject({
      type: z.literal("matching"),
      left: list(2),
      right: list(2),
    }),
    z.strictObject({ type: z.literal("ordering"), items: list(2) }),
    z.strictObject({ type: z.literal("short_answer") }),
    z.strictObject({ type: z.literal("extended_response") }),
    z.strictObject({
      type: z.literal("spoken_response"),
      media: reference.optional(),
    }),
  ])
  .refine(
    (f) => f.type !== "matching" || f.left.length === f.right.length,
    "Provide an equal number of matching items.",
  );
export const question = z.strictObject({
  prompt: z.string().trim().min(1).max(5000),
  domain,
  difficulty,
  fields,
});
export type Question = z.infer<typeof question>;
export type Reference = z.infer<typeof reference>;
export type Material = z.infer<typeof material>;
export type QuestionVersion = Reference & { bankId: string; content: Question };

export function withinQuestionLimits(fields: Question["fields"]) {
  if ("options" in fields) return fields.options.length <= 10;
  if ("left" in fields) return fields.left.length <= 20;
  if ("items" in fields) return fields.items.length <= 20;
  if ("blanks" in fields) return fields.blanks.length <= 20;
  return true;
}
