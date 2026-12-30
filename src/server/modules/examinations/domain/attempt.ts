import { z } from "zod";
import {
  answer,
  type Delivery,
  type Item,
} from "@/shared/contracts/examinations/examination";
import type { Loss } from "./deadline";
import { present, requireExam, type Version } from "./examination";
export type Attempt = Omit<Delivery, "serverNow"> & {
  loss?: Loss;
  replacementFor?: string;
  learner: string;
  context: string;
  request: string;
  updated: number;
  lastMutation: string | null;
  assignmentId?: string | null;
};

export type InstitutionAttemptCaps = Readonly<{
  organizationId: string;
  assignmentId: string;
  deadlineAt: number | null;
  attemptLimit: number | null;
}>;
export const change = z.strictObject({
  revision: z.int().nonnegative(),
  mutation: z.uuid(),
  answer,
  flag: z.boolean(),
  next: z.int().nonnegative(),
  submit: z.boolean(),
});
export function start(
  v: Version,
  learner: string,
  context: string,
  request: string,
  now: number,
  institution?: InstitutionAttemptCaps,
): Attempt {
  const items = present(v);
  requireExam(
    items.length &&
      items.every(
        (item) =>
          item.material?.kind !== "audio" &&
          item.question.content.fields.type !== "spoken_response",
      ),
    "Required media is unavailable.",
  );
  const { title, instructions, settings } = v.definition;
  return {
    id: crypto.randomUUID(),
    examId: v.id,
    version: v.version,
    learner,
    context,
    request,
    title,
    instructions,
    settings,
    items,
    revision: 0,
    state: {
      answers: items.map(() => []),
      flags: items.map(() => false),
      position: 0,
    },
    started: now,
    updated: now,
    deadline: earliestDeadline(
      settings.durationMinutes === null
        ? null
        : now + settings.durationMinutes * 60000,
      institution?.deadlineAt ?? null,
    ),
    submitted: null,
    status: "active",
    lastMutation: null,
    assignmentId: institution?.assignmentId ?? null,
  };
}

function earliestDeadline(
  durationDeadline: number | null,
  assignmentDeadline: number | null,
): number | null {
  if (durationDeadline === null) return assignmentDeadline;
  if (assignmentDeadline === null) return durationDeadline;
  return Math.min(durationDeadline, assignmentDeadline);
}
export function validateAnswer(item: Item, a: string[]) {
  const f = item.question.content.fields;
  const indices = (values: { id: string }[]) =>
    a.every((x) => x === "" || values.some((v) => v.id === x)) &&
    new Set(a.filter(Boolean)).size === a.filter(Boolean).length;
  switch (f.type) {
    case "single_choice":
      return a.length <= 1 && indices(f.options);
    case "multiple_choice":
      return a.length <= f.options.length && indices(f.options);
    case "true_false":
      return a.length <= 1 && indices([{ id: "true" }, { id: "false" }]);
    case "fill_in_the_blank":
      return a.length <= f.blanks.length;
    case "matching":
      return a.length <= f.left.length && indices(f.right);
    case "ordering":
      return a.length <= f.items.length && indices(f.items);
    case "short_answer":
      return a.length <= 1 && (a[0]?.length ?? 0) <= 2000;
    case "extended_response":
      return a.length <= 1 && (a[0]?.length ?? 0) <= 10000;
    case "spoken_response":
      return false;
  }
}
export function complete(item: Item, a: string[]) {
  const f = item.question.content.fields;
  const count =
    f.type === "matching"
      ? f.left.length
      : f.type === "fill_in_the_blank"
        ? f.blanks.length
        : f.type === "ordering"
          ? f.items.length
          : 1;
  return a.length >= count && a.every((x) => x.trim());
}
export function update(a: Attempt, input: unknown, now: number): Attempt {
  const c = change.parse(input);
  if (a.lastMutation === c.mutation) return a;
  requireExam(
    a.status === "active" && a.revision === c.revision,
    "Attempt changed. Reload to recover saved answers.",
  );
  requireExam(a.deadline === null || a.deadline > now, "Time has expired.");
  const { position } = a.state;
  requireExam(
    c.next < a.items.length &&
      (a.settings.backward || c.next === position || c.next === position + 1),
    "Navigation is restricted.",
  );
  requireExam(!c.flag || a.settings.flagging);
  requireExam(
    validateAnswer(a.items[position], c.answer),
    "Check the answer format.",
  );
  const answers = [...a.state.answers],
    flags = [...a.state.flags];
  answers[position] = c.answer;
  flags[position] = c.flag;
  requireExam(
    JSON.stringify(answers).length < 2000000,
    "Responses exceed storage capacity.",
  );
  if (
    !a.settings.backward &&
    c.next !== position &&
    !a.settings.allowUnanswered
  )
    requireExam(
      complete(a.items[position], c.answer),
      "Answer before continuing.",
    );
  if (c.submit) {
    requireExam(
      a.settings.backward || position === a.items.length - 1,
      "Finish the remaining questions.",
    );
    requireExam(
      a.settings.allowUnanswered ||
        a.items.every((q, i) => complete(q, answers[i])),
      "Complete every answer before submitting.",
    );
  }
  return {
    ...a,
    state: { answers, flags, position: c.next },
    revision: a.revision + 1,
    lastMutation: c.mutation,
    updated: now,
    status: c.submit ? "submitted" : "active",
    submitted: c.submit ? now : null,
  };
}
export function delivery(a: Attempt, serverNow: number): Delivery {
  const {
    id,
    examId,
    version,
    title,
    instructions,
    settings,
    items,
    revision,
    state,
    started,
    deadline,
    submitted,
    status,
  } = a;
  return {
    id,
    examId,
    version,
    title,
    instructions,
    settings,
    items,
    revision,
    state,
    started,
    deadline,
    submitted,
    status,
    serverNow,
  };
}
