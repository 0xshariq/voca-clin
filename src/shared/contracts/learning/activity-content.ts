import { z } from "zod";

const identifierSchema = z.string().trim().min(1).max(128);
const contentTextSchema = z.string().min(1).max(50_000);

export const activitySchemaVersion = 1 as const;
export const languageSkills = [
  "reading",
  "listening",
  "writing",
  "speaking",
] as const;
export const activityTypes = [
  "reading",
  "listening",
  "video",
  "single_choice",
  "multiple_choice",
  "true_false",
  "fill_in_the_blank",
  "matching",
  "ordering",
  "short_answer",
  "extended_response",
  "speaking_practice",
] as const;

export const languageSkillSchema = z.enum(languageSkills);
export const activityTypeSchema = z.enum(activityTypes);

const uniqueSkillsSchema = z
  .array(languageSkillSchema)
  .min(1)
  .max(languageSkills.length)
  .refine((skills) => new Set(skills).size === skills.length, {
    message: "Language skills must be unique.",
  });

export const mediaReferenceSchema = z
  .object({
    mediaId: identifierSchema,
    version: z.number().int().positive(),
  })
  .strict();

export const readingBlockSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("heading"),
      level: z.union([z.literal(2), z.literal(3)]),
      text: contentTextSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("paragraph"),
      text: contentTextSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("list"),
      ordered: z.boolean(),
      items: z.array(contentTextSchema).min(1).max(100),
    })
    .strict(),
  z
    .object({
      type: z.literal("quotation"),
      text: contentTextSchema,
      attribution: z.string().max(500).optional(),
    })
    .strict(),
]);

const activityBaseSchema = z.object({
  schemaVersion: z.literal(activitySchemaVersion),
  id: identifierSchema,
  version: z.number().int().positive(),
  title: contentTextSchema,
  description: z.string().max(5_000).optional(),
  skills: uniqueSkillsSchema,
});

const optionSchema = z
  .object({
    id: identifierSchema,
    text: contentTextSchema,
  })
  .strict();

const distinctOptionsSchema = z
  .array(optionSchema)
  .min(2)
  .max(100)
  .refine(
    (options) => new Set(options.map(({ id }) => id)).size === options.length,
    {
      message: "Option IDs must be unique.",
    },
  );

const responseConstraintsSchema = z
  .object({
    minLength: z.number().int().nonnegative().max(50_000).optional(),
    maxLength: z.number().int().positive().max(50_000).optional(),
    instructions: z.string().max(2_000).optional(),
  })
  .strict()
  .superRefine((constraints, context) => {
    if (
      constraints.minLength !== undefined &&
      constraints.maxLength !== undefined &&
      constraints.minLength > constraints.maxLength
    ) {
      context.addIssue({
        code: "custom",
        message: "Minimum response length cannot exceed maximum length.",
        path: ["minLength"],
      });
    }
  });

const readingPayloadSchema = z
  .object({
    blocks: z.array(readingBlockSchema).min(1).max(500),
    passage: z.string().max(50_000).optional(),
    mediaReferences: z.array(mediaReferenceSchema).max(50).optional(),
  })
  .strict();

const listeningPayloadSchema = z
  .object({
    audio: mediaReferenceSchema,
    transcript: z.string().max(50_000).optional(),
    instructions: contentTextSchema,
  })
  .strict();

const videoPayloadSchema = z
  .object({
    video: mediaReferenceSchema,
    captions: z.string().max(50_000).optional(),
    transcript: z.string().max(50_000).optional(),
    instructions: contentTextSchema,
  })
  .strict();

const choicePayloadSchema = z
  .object({
    prompt: contentTextSchema,
    options: distinctOptionsSchema,
  })
  .strict();

const fillInTheBlankPayloadSchema = z
  .object({
    prompt: z
      .array(
        z.discriminatedUnion("type", [
          z
            .object({ type: z.literal("text"), text: z.string().max(50_000) })
            .strict(),
          z.object({ type: z.literal("blank"), id: identifierSchema }).strict(),
        ]),
      )
      .min(1)
      .max(500),
  })
  .strict()
  .superRefine((payload, context) => {
    const blankIds = payload.prompt
      .filter((segment) => segment.type === "blank")
      .map((segment) => segment.id);
    if (!blankIds.length || new Set(blankIds).size !== blankIds.length) {
      context.addIssue({
        code: "custom",
        message: "A fill-in-the-blank prompt needs unique blank IDs.",
        path: ["prompt"],
      });
    }
  });

const matchingItemSchema = z
  .object({
    id: identifierSchema,
    text: contentTextSchema,
  })
  .strict();

const matchingPayloadSchema = z
  .object({
    prompt: contentTextSchema,
    leftItems: z.array(matchingItemSchema).min(1).max(100),
    rightItems: z.array(matchingItemSchema).min(1).max(100),
  })
  .strict()
  .superRefine((payload, context) => {
    const ids = [
      ...payload.leftItems.map(({ id }) => id),
      ...payload.rightItems.map(({ id }) => id),
    ];
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        message: "Matching item IDs must be unique across both sets.",
        path: ["leftItems"],
      });
    }
  });

const orderingPayloadSchema = z
  .object({
    prompt: contentTextSchema,
    items: z.array(matchingItemSchema).min(2).max(100),
  })
  .strict()
  .superRefine((payload, context) => {
    if (
      new Set(payload.items.map(({ id }) => id)).size !== payload.items.length
    ) {
      context.addIssue({
        code: "custom",
        message: "Ordering item IDs must be unique.",
        path: ["items"],
      });
    }
  });

const shortAnswerPayloadSchema = z
  .object({
    prompt: contentTextSchema,
    responseConstraints: responseConstraintsSchema.optional(),
  })
  .strict();

const extendedResponsePayloadSchema = z
  .object({
    prompt: contentTextSchema,
    responseConstraints: responseConstraintsSchema.optional(),
  })
  .strict();

const speakingPracticePayloadSchema = z
  .object({
    prompt: contentTextSchema,
    instructions: contentTextSchema,
    referenceAudio: mediaReferenceSchema.optional(),
  })
  .strict();

export const activityContentSchema = z.discriminatedUnion("type", [
  activityBaseSchema.extend({
    type: z.literal("reading"),
    payload: readingPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("listening"),
    payload: listeningPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("video"),
    payload: videoPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("single_choice"),
    payload: choicePayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("multiple_choice"),
    payload: choicePayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("true_false"),
    payload: z.object({ statement: contentTextSchema }).strict(),
  }),
  activityBaseSchema.extend({
    type: z.literal("fill_in_the_blank"),
    payload: fillInTheBlankPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("matching"),
    payload: matchingPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("ordering"),
    payload: orderingPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("short_answer"),
    payload: shortAnswerPayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("extended_response"),
    payload: extendedResponsePayloadSchema,
  }),
  activityBaseSchema.extend({
    type: z.literal("speaking_practice"),
    payload: speakingPracticePayloadSchema,
  }),
]);

export type ActivityContent = z.infer<typeof activityContentSchema>;
export type ActivityType = z.infer<typeof activityTypeSchema>;
export type LanguageSkill = z.infer<typeof languageSkillSchema>;
export type MediaReference = z.infer<typeof mediaReferenceSchema>;
export type ReadingBlock = z.infer<typeof readingBlockSchema>;
