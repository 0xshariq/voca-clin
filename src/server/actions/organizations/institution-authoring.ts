"use server";

import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { projectQuestion } from "@/server/modules/question-bank";
import { id as identifier } from "@/shared/contracts/question-bank/question";

export async function readInstitutionAuthorQuestion(
  organizationId: string,
  bankId: string,
  questionId: string,
) {
  const learner = await getCurrentLearner();
  if (
    !learner ||
    !organizationId ||
    !identifier.safeParse(bankId).success ||
    !identifier.safeParse(questionId).success
  ) {
    return null;
  }
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: learner.actor.userId,
  });
  // Teachers are read-only and cannot access answer keys.
  if (!authoring.canAuthor) return null;
  const { banks } = authoring.runtime();
  const question = (await banks.questions(bankId)).find(
    (candidate) => candidate.id === questionId && !candidate.retired,
  );
  if (!question) return null;
  const projected = projectQuestion(question);
  return {
    id: projected.id,
    version: projected.version,
    bankId,
    content: projected.content,
    key: question.key,
  };
}
