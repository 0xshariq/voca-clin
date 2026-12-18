import { z } from "zod";
import { activitySchemaVersion } from "@/shared/contracts/learning/activity-content";

const identifierSchema = z.string().trim().min(1).max(128);
const answerTextSchema = z.string().min(1).max(50_000);
const explanationSchema = z.string().max(5_000).optional();

const evaluationBaseSchema = z.object({
  schemaVersion: z.literal(activitySchemaVersion),
  activityId: identifierSchema,
  activityVersion: z.number().int().positive(),
});

export const activityEvaluationSchema = z.discriminatedUnion("type", [
  evaluationBaseSchema
    .extend({
      type: z.literal("single_choice"),
      answerKey: z
        .object({
          correctOptionId: identifierSchema,
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("multiple_choice"),
      answerKey: z
        .object({
          correctOptionIds: z.array(identifierSchema).min(1).max(100),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("true_false"),
      answerKey: z
        .object({
          expectedAnswer: z.boolean(),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("fill_in_the_blank"),
      answerKey: z
        .object({
          blanks: z
            .array(
              z
                .object({
                  blankId: identifierSchema,
                  acceptedAnswers: z.array(answerTextSchema).min(1).max(100),
                })
                .strict(),
            )
            .min(1)
            .max(100),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("matching"),
      answerKey: z
        .object({
          pairs: z
            .array(
              z
                .object({
                  leftId: identifierSchema,
                  rightId: identifierSchema,
                })
                .strict(),
            )
            .min(1)
            .max(100),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("ordering"),
      answerKey: z
        .object({
          orderedItemIds: z.array(identifierSchema).min(2).max(100),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("short_answer"),
      answerKey: z
        .object({
          acceptedAnswers: z.array(answerTextSchema).min(1).max(100).optional(),
          explanation: explanationSchema,
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("extended_response"),
      answerKey: z
        .object({
          rubric: z.array(answerTextSchema).min(1).max(100).optional(),
        })
        .strict(),
    })
    .strict(),
  evaluationBaseSchema
    .extend({
      type: z.literal("speaking_practice"),
      answerKey: z
        .object({
          rubric: z.array(answerTextSchema).min(1).max(100).optional(),
        })
        .strict(),
    })
    .strict(),
]);

export {
  type ActivityContent,
  type ActivityType,
  activityContentSchema,
  activitySchemaVersion,
  activityTypeSchema,
  activityTypes,
  type LanguageSkill,
  languageSkillSchema,
  languageSkills,
  type MediaReference,
  mediaReferenceSchema,
  type ReadingBlock,
  readingBlockSchema,
} from "@/shared/contracts/learning/activity-content";

export type ActivityEvaluation = z.infer<typeof activityEvaluationSchema>;
