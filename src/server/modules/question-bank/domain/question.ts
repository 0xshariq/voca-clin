import {
  authorQuestion,
  type PrivateKey,
} from "@/shared/contracts/question-bank/authoring";
import {
  type QuestionVersion,
  question,
  withinQuestionLimits,
} from "@/shared/contracts/question-bank/question";
import { validKey } from "./answer-key";
export type Owner = {
  kind: "personal" | "institution" | "platform";
  id: string;
};
export type Bank = {
  id: string;
  owner: Owner;
  title: string;
  revision: number;
};
export type StoredQuestion = QuestionVersion & {
  key: PrivateKey | null;
  owner: Owner;
  revision: number;
  retired: boolean;
};
export function sameOwner(a: Owner, b: Owner) {
  return a.kind === b.kind && a.id === b.id;
}
export function createVersion(
  bank: Bank,
  input: unknown,
  previous?: StoredQuestion,
): StoredQuestion {
  if (
    previous &&
    (previous.bankId !== bank.id ||
      previous.retired ||
      !sameOwner(bank.owner, previous.owner))
  )
    throw new Error("Question unavailable");
  const { content, key } = authorQuestion.parse(input);
  if (!withinQuestionLimits(content.fields))
    throw new Error(
      "Use up to 10 choice options or 20 matching, ordering or blank fields.",
    );
  if (key && !validKey(content, key))
    throw new Error("Invalid answer references");
  if (
    content.domain === "medical_knowledge" &&
    bank.owner.kind !== "institution"
  )
    throw new Error("Institution required");
  return {
    id: previous?.id ?? crypto.randomUUID(),
    version: crypto.randomUUID(),
    owner: bank.owner,
    bankId: bank.id,
    revision: (previous?.revision ?? 0) + 1,
    retired: false,
    key,
    content,
  };
}
export function projectQuestion(q: StoredQuestion): QuestionVersion {
  return {
    id: q.id,
    version: q.version,
    bankId: q.bankId,
    content: question.parse(q.content),
  };
}
