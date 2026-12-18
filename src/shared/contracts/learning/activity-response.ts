import { z } from "zod";
import { activitySchemaVersion } from "./activity-content";

const MAX_ACTIVITY_RESPONSE_ITEMS = 100;
const MAX_ACTIVITY_RESPONSE_IDENTIFIER_LENGTH = 128;
const MAX_ACTIVITY_RESPONSE_TEXT_LENGTH = 50_000;
const MAX_JSON_ESCAPED_CODE_UNIT_LENGTH = 6;

export const maxActivityResponseTransportLength =
  MAX_ACTIVITY_RESPONSE_ITEMS *
    (MAX_ACTIVITY_RESPONSE_TEXT_LENGTH * MAX_JSON_ESCAPED_CODE_UNIT_LENGTH +
      MAX_ACTIVITY_RESPONSE_IDENTIFIER_LENGTH *
        MAX_JSON_ESCAPED_CODE_UNIT_LENGTH +
      128) +
  2 *
    MAX_ACTIVITY_RESPONSE_ITEMS *
    MAX_ACTIVITY_RESPONSE_IDENTIFIER_LENGTH *
    MAX_JSON_ESCAPED_CODE_UNIT_LENGTH +
  1_024;

const identifierSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_ACTIVITY_RESPONSE_IDENTIFIER_LENGTH);
const responseTextSchema = z.string().max(MAX_ACTIVITY_RESPONSE_TEXT_LENGTH);

const distinctIdentifiersSchema = z
  .array(identifierSchema)
  .max(MAX_ACTIVITY_RESPONSE_ITEMS)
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
        .max(MAX_ACTIVITY_RESPONSE_ITEMS)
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
        .max(MAX_ACTIVITY_RESPONSE_ITEMS)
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
