import { z } from "zod";

export const objectiveRubricSchema = z.strictObject({
  id: z.string().min(1).max(128),
  version: z.string().min(1).max(256),
  examinationId: z.string().min(1).max(128),
  examinationVersion: z.string().min(1).max(128),
  method: z.literal("pinned-objective-key-v1"),
  criteria: z
    .array(
      z.strictObject({
        questionId: z.string().min(1).max(128),
        questionVersion: z.string().min(1).max(128),
      }),
    )
    .min(1)
    .max(200),
});

export type ObjectiveRubric = z.infer<typeof objectiveRubricSchema>;

export function objectiveRubricFor(input: {
  examinationId: string;
  examinationVersion: string;
  questions: readonly { id: string; version: string }[];
}): ObjectiveRubric {
  return objectiveRubricSchema.parse({
    id: input.examinationId,
    version: `${input.examinationVersion}:pinned-objective-key-v1`,
    examinationId: input.examinationId,
    examinationVersion: input.examinationVersion,
    method: "pinned-objective-key-v1",
    criteria: input.questions.map(({ id, version }) => ({
      questionId: id,
      questionVersion: version,
    })),
  });
}
