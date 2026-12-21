import { z } from "zod";
import { id, question } from "./question";

const text = z
  .string()
  .min(1)
  .max(20000)
  .refine((x) => x.trim().length > 0);
export const privateKey = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("single_choice"), option: id }),
  z.strictObject({
    type: z.literal("multiple_choice"),
    options: z.array(id).min(1).max(50),
  }),
  z.strictObject({ type: z.literal("true_false"), value: z.boolean() }),
  z.strictObject({
    type: z.literal("fill_in_the_blank"),
    blanks: z
      .array(z.strictObject({ id, alternatives: z.array(text).min(1).max(50) }))
      .max(50),
  }),
  z.strictObject({
    type: z.literal("matching"),
    pairs: z.array(z.strictObject({ left: id, right: id })).max(50),
  }),
  z.strictObject({
    type: z.literal("ordering"),
    sequence: z.array(id).max(50),
  }),
  z.strictObject({ type: z.literal("short_answer"), reference: text }),
  z.strictObject({ type: z.literal("extended_response"), reference: text }),
]);
export const authorQuestion = z.strictObject({
  content: question,
  key: privateKey.nullable(),
});
export type PrivateKey = z.infer<typeof privateKey>;
