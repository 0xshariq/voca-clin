"use server";
import { z } from "zod";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { assessments } from "@/server/application/composition/examinations";
import { change, ExamError, requireExam } from "@/server/modules/examinations";
import { id } from "@/shared/contracts/question-bank/question";

const examId = z.union([id, z.string().regex(/^[a-f0-9]{24}$/)]);
const command = z.strictObject({
  op: z.literal("change"),
  id: examId,
  attempt: id,
  change,
});
export async function assessmentAction(input: unknown) {
  try {
    const c = command.parse(input);
    const learner = await getCurrentLearner();
    requireExam(learner, "Sign in again to continue.");
    const runtime = await assessments(learner.actor.userId);
    return await runtime.transaction(async ({ service }) => {
      const result = await service.mutate(c.id, c.attempt, c.change);
      if (result === "frozen")
        return {
          error:
            "Access ended. Your attempt has been frozen without submission.",
        };
      if (result === "expired")
        return {
          error: "Time expired. Your previously saved answers were submitted.",
        };
      return { delivery: result };
    });
  } catch (error) {
    return {
      uncertain: !(error instanceof ExamError || error instanceof z.ZodError),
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
