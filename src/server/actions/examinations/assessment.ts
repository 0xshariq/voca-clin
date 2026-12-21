"use server";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { assessments } from "@/server/application/composition/examinations";
import { change, ExamError, requireExam } from "@/server/modules/examinations";
import { draft } from "@/shared/contracts/examinations/examination";
import { authorQuestion } from "@/shared/contracts/question-bank/authoring";
import {
  id,
  label,
  reference,
} from "@/shared/contracts/question-bank/question";

const existing = z
  .strictObject({ id, revision: z.int().positive() })
  .optional();
const examId = z.union([id, z.string().regex(/^[a-f0-9]{24}$/)]);
const command = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("bank"), title: label, existing }),
  z.strictObject({
    op: z.literal("question"),
    bankId: id,
    content: authorQuestion,
    previous: reference.optional(),
    retire: z.boolean(),
  }),
  z.strictObject({
    op: z.literal("exam"),
    existing,
    content: draft,
    action: z.enum(["draft", "activate", "retire"]),
  }),
  z.strictObject({ op: z.literal("start"), id: examId, request: id }),
  z.strictObject({ op: z.literal("change"), id: examId, attempt: id, change }),
]);
export async function assessmentAction(input: unknown) {
  try {
    const c = command.parse(input);
    const learner = await getCurrentLearner();
    requireExam(learner, "Sign in again to continue.");
    const runtime = await assessments(learner.actor.userId);
    if (c.op === "start" || c.op === "change") await runtime.reconcile(c.id);
    return await runtime.transaction(async ({ banks, service, owner }) => {
      switch (c.op) {
        case "bank":
          return { id: await banks.saveBank(c.title, c.existing) };
        case "question":
          return {
            id: await banks.save(c.bankId, c.content, c.previous, c.retire),
          };
        case "exam":
          return {
            id: await service.edit(
              owner,
              c.content,
              c.existing,
              c.action,
              banks.resolve,
            ),
          };
        case "start":
          return { id: await service.begin(c.id, c.request) };
        case "change":
          return { delivery: await service.mutate(c.id, c.attempt, c.change) };
      }
    });
  } catch (error) {
    return {
      error:
        error instanceof ExamError
          ? error.message
          : error instanceof z.ZodError
            ? `Check the required fields. ${error.issues[0].message}`
            : "Unable to save. Check your connection and reload if the record changed.",
    };
  }
}
export async function readAuthorQuestion(bankId: string, questionId: string) {
  const learner = await getCurrentLearner();
  if (
    !learner ||
    !id.safeParse(bankId).success ||
    !id.safeParse(questionId).success
  )
    return null;
  const { banks } = await assessments(learner.actor.userId);
  const q = (await banks.questions(bankId)).find(
    (q) => q.id === questionId && !q.retired,
  );
  if (!q) return null;
  return {
    id: q.id,
    version: q.version,
    bankId,
    content: q.content,
    key: q.key,
  };
}
