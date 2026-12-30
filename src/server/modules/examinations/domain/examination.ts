import {
  type Owner,
  projectQuestion,
  type StoredQuestion,
  sameOwner,
  validKey,
} from "@/server/modules/question-bank";
import {
  type Draft,
  draft,
  type Item,
} from "@/shared/contracts/examinations/examination";
import { withinQuestionLimits } from "@/shared/contracts/question-bank/question";
export class ExamError extends Error {}
export function requireExam(
  condition: unknown,
  message = "This assessment is unavailable.",
): asserts condition {
  if (!condition) throw new ExamError(message);
}
export type Examination = {
  id: string;
  owner: Owner;
  revision: number;
  draft: Draft;
  active: string | null;
  retired: boolean;
};
export type Version = {
  id: string;
  version: string;
  owner: Owner;
  definition: Draft;
  questions: StoredQuestion[];
};
export function validateDraft(input: unknown, owner: Owner) {
  const d = draft.parse(input);
  requireExam(
    d.settings.durationMinutes === null ||
      Number.isFinite(
        new Date(Date.now() + d.settings.durationMinutes * 60000).getTime(),
      ),
    "Duration is outside the supported timer range.",
  );
  requireExam(
    d.visibility ===
      (
        {
          personal: "private",
          platform: "eligible_platform",
          institution: "institution_restricted",
        } as const
      )[owner.kind],
  );
  requireExam(owner.kind === "institution" || d.domain !== "medical_knowledge");
  requireExam(
    owner.kind !== "personal" || ["practice", "mock"].includes(d.purpose),
  );
  requireExam(
    (owner.kind === "personal") === !!d.settings.evaluationIntent,
    "Check evaluation intent.",
  );
  const groups = d.sections.flatMap((s) => s.groups);
  const ids = [
    ...d.sections,
    ...groups,
    ...groups.flatMap((g) => g.questions),
  ].map((x) => x.id);
  requireExam(
    new Set(ids).size === ids.length,
    "Each question, section and group needs a unique identity.",
  );
  requireExam(
    groups.flatMap((g) => g.questions).length <= 200 &&
      JSON.stringify(d).length < 500000,
    "This assessment is too large to save.",
  );
  return d;
}
export function freezeVersion(
  exam: Examination,
  questions: StoredQuestion[],
  version = crypto.randomUUID(),
) {
  const d = validateDraft(exam.draft, exam.owner);
  requireExam(
    !exam.retired && d.purpose !== "placement",
    "Placement is not available yet.",
  );
  requireExam(
    d.settings.backward || !d.settings.flagging,
    "Disable flagging when backward navigation is disabled.",
  );
  requireExam(
    d.sections.length &&
      d.sections.every(
        (s) => s.groups.length && s.groups.every((g) => g.questions.length),
      ),
    "Add questions to every section and group.",
  );
  const groups = d.sections.flatMap((s) => s.groups);
  requireExam(
    !groups.some((g) => g.material?.kind === "audio"),
    "Audio delivery is unavailable.",
  );
  const refs = groups.flatMap((g) => g.questions);
  requireExam(refs.length === questions.length);
  const pinned = refs.map((ref) => {
    const q = questions.find(
      (q) => q.id === ref.id && q.version === ref.version,
    );
    requireExam(
      q && !q.retired && sameOwner(q.owner, exam.owner),
      "A question is retired or unavailable. Update the draft.",
    );
    requireExam(
      q.content.fields.type !== "spoken_response",
      "Spoken responses are unavailable.",
    );
    requireExam(
      withinQuestionLimits(q.content.fields),
      "Use up to 10 choice options or 20 matching, ordering or blank fields.",
    );
    requireExam(
      d.settings.evaluationIntent !== "evaluated" || validKey(q.content, q.key),
      "Complete every objective key for evaluated exams.",
    );
    return q;
  });
  requireExam(
    JSON.stringify(pinned).length +
      groups.reduce(
        (total, g) =>
          total + g.questions.length * JSON.stringify(g.material).length,
        0,
      ) +
      d.sections.reduce(
        (total, s) =>
          total +
          s.groups.flatMap((g) => g.questions).length *
            (s.instructions.length + s.title.length),
        0,
      ) <
      2000000,
    "Reduce the size of the questions before activating.",
  );
  return {
    id: exam.id,
    version,
    owner: exam.owner,
    definition: d,
    questions: pinned,
  } satisfies Version;
}
export function requireDeliverableVersion(version: Version) {
  const { owner, definition, questions } = version;
  if (
    owner.kind === "personal" &&
    definition.settings.evaluationIntent === "self_practice"
  )
    return;
  for (const question of questions) {
    requireExam(
      question.key &&
        !["short_answer", "extended_response", "spoken_response"].includes(
          question.content.fields.type,
        ) &&
        validKey(question.content, question.key),
      "Complete every objective key for evaluated exams.",
    );
    requireExam(
      owner.kind !== "platform" ||
        question.content.domain === definition.domain,
      "Use questions from the examination domain.",
    );
  }
}

function order<T>(items: T[], shuffle: boolean, random: () => number) {
  const copy = [...items];
  if (shuffle)
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
  return copy;
}
export function present(v: Version, random = Math.random): Item[] {
  const { sections, settings } = v.definition;
  return sections.flatMap((s) =>
    order(s.groups, s.shuffle ?? settings.shuffleQuestions, random).flatMap(
      (g) =>
        g.questions.map((ref) => {
          const q = v.questions.find(
            (q) => q.id === ref.id && q.version === ref.version,
          );
          requireExam(q);
          const question = projectQuestion(q);
          const f = question.content.fields;
          const options =
            "options" in f ? f.options : f.type === "matching" ? f.right : [];
          return {
            sectionId: s.id,
            sectionTitle: s.title,
            instructions: s.instructions,
            groupId: g.id,
            material: g.material
              ? { ...g.material, id: g.id, version: v.version }
              : null,
            question,
            optionOrder: order(
              options.map((_, i) => i),
              settings.shuffleOptions,
              random,
            ),
          };
        }),
    ),
  );
}
