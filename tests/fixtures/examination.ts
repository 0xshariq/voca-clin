import {
  type Examination,
  freezeVersion,
  start,
} from "@/server/modules/examinations";
import { type Bank, createVersion } from "@/server/modules/question-bank";
export const uuid = () => crypto.randomUUID();
export function fixture() {
  const bank: Bank = {
    owner: { kind: "personal", id: "learner" },
    id: uuid(),
    title: "My bank",
    revision: 1,
  };
  const input = {
    content: {
      prompt: "Choose",
      domain: "general_language",
      difficulty: "unspecified",
      fields: { type: "true_false" },
    },
    key: { type: "true_false", value: true },
  };
  const question = createVersion(bank, input);
  const exam: Examination = {
    id: uuid(),
    owner: bank.owner,
    revision: 1,
    active: null,
    retired: false,
    draft: {
      title: "Private",
      description: "",
      instructions: "Read",
      purpose: "practice",
      visibility: "private",
      domain: "general_language",
      difficulty: "unspecified",
      framework: null,
      settings: {
        durationMinutes: 1,
        attemptLimit: 1,
        shuffleQuestions: true,
        shuffleOptions: true,
        backward: true,
        flagging: true,
        allowUnanswered: false,
        review: true,
        evaluationIntent: "evaluated",
      },
      sections: [
        {
          id: uuid(),
          title: "One",
          instructions: "Answer",
          shuffle: null,
          groups: [
            {
              id: uuid(),
              material: { kind: "case", text: "Text" },
              questions: [{ id: question.id, version: question.version }],
            },
          ],
        },
      ],
    },
  };
  const version = freezeVersion(exam, [question]);
  exam.active = version.version;
  const attempt = start(version, "learner", "personal:learner", uuid(), 1000);
  const change = {
    mutation: uuid(),
    revision: 0,
    answer: ["true"],
    flag: false,
    next: 0,
    submit: false,
  };
  return { bank, input, question, exam, version, attempt, change };
}
