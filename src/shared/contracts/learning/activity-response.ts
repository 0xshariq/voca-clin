import { z } from "zod";
import { activitySchemaVersion } from "./activity-content";

const identifierSchema = z.string().trim().min(1).max(128);
const responseTextSchema = z.string().max(50_000);

const distinctIdentifiersSchema = z
  .array(identifierSchema)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Response identifiers must be unique.",
  });

export const activityResponseSchema = z.discriminatedUnion("type", [
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("single_choice"),
      selectedOptionId: identifierSchema,
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("multiple_choice"),
      selectedOptionIds: distinctIdentifiersSchema,
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("true_false"),
      answer: z.boolean(),
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("fill_in_the_blank"),
      answers: z
        .array(
          z
            .object({
              blankId: identifierSchema,
              response: responseTextSchema,
            })
            .strict(),
        )
        .max(100)
        .refine(
          (answers) =>
            new Set(answers.map(({ blankId }) => blankId)).size ===
            answers.length,
          { message: "Blank responses must have unique IDs." },
        ),
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("matching"),
      pairs: z
        .array(
          z
            .object({
              leftId: identifierSchema,
              rightId: identifierSchema,
            })
            .strict(),
        )
        .max(100)
        .refine(
          (pairs) =>
            new Set(pairs.map(({ leftId }) => leftId)).size === pairs.length &&
            new Set(pairs.map(({ rightId }) => rightId)).size === pairs.length,
          { message: "Matching responses must use unique items." },
        ),
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("ordering"),
      orderedItemIds: distinctIdentifiersSchema,
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("short_answer"),
      text: responseTextSchema,
    })
    .strict(),
  z
    .object({
      schemaVersion: z.literal(activitySchemaVersion),
      type: z.literal("extended_response"),
      text: responseTextSchema,
    })
    .strict(),
]);

export type ActivityResponse = z.infer<typeof activityResponseSchema>;
