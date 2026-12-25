import { z } from "zod";

const identifier = z.string().min(1).max(128);

export const assessmentResultSchema = z
  .strictObject({
    id: z.uuid(),
    learnerUserId: identifier,
    attemptId: identifier,
    examinationId: identifier,
    examinationVersion: identifier,
    rubricId: identifier,
    rubricVersion: z.string().min(1).max(256),
    method: z.literal("automatic-objective"),
    provenance: z.strictObject({
      kind: z.literal("system"),
      actorId: z.literal("vocaclin-evaluation-engine"),
    }),
    status: z.enum(["pending", "released"]),
    revision: z.number().int().positive(),
    supersedesId: z.uuid().nullable(),
    itemOutcomes: z
      .array(
        z.strictObject({
          questionId: identifier,
          questionVersion: identifier,
          outcome: z.enum(["correct", "incorrect", "manual_pending"]),
        }),
      )
      .min(1)
      .max(200),
    correctItems: z.number().int().nonnegative(),
    evaluatedItems: z.number().int().nonnegative(),
    pendingItems: z.number().int().nonnegative(),
    createdAt: z.date(),
    releasedAt: z.date().nullable(),
  })
  .superRefine((result, context) => {
    const correctItems = result.itemOutcomes.filter(
      ({ outcome }) => outcome === "correct",
    ).length;
    const pendingItems = result.itemOutcomes.filter(
      ({ outcome }) => outcome === "manual_pending",
    ).length;
    const evaluatedItems = result.itemOutcomes.length - pendingItems;

    if (
      result.correctItems !== correctItems ||
      result.evaluatedItems !== evaluatedItems ||
      result.pendingItems !== pendingItems
    ) {
      context.addIssue({
        code: "custom",
        message: "Result totals must match the recorded item outcomes.",
        path: ["evaluatedItems"],
      });
    }
    if (
      result.status === "released" &&
      (result.pendingItems !== 0 || result.releasedAt === null)
    ) {
      context.addIssue({
        code: "custom",
        message: "A released result must have complete automatic evaluation.",
        path: ["status"],
      });
    }
    if (result.status === "pending" && result.releasedAt !== null) {
      context.addIssue({
        code: "custom",
        message: "A pending result cannot have a release time.",
        path: ["releasedAt"],
      });
    }
    if (
      Number.isNaN(result.createdAt.getTime()) ||
      (result.releasedAt !== null && Number.isNaN(result.releasedAt.getTime()))
    ) {
      context.addIssue({
        code: "custom",
        message: "Result timestamps must be valid.",
        path: ["createdAt"],
      });
    }
  });

export type AssessmentResult = z.infer<typeof assessmentResultSchema>;

export function resultStatusLabel(status: AssessmentResult["status"]) {
  return status === "released" ? "Released" : "Pending evaluation";
}
