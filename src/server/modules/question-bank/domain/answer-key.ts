import type { PrivateKey } from "@/shared/contracts/question-bank/authoring";
import type { Question } from "@/shared/contracts/question-bank/question";

function valid(ids: string[], choices: { id: string }[], all = true) {
  return (
    (!all || ids.length === choices.length) &&
    new Set(ids).size === ids.length &&
    ids.every((id) => choices.some((c) => c.id === id))
  );
}
export function validKey({ fields: f }: Question, key: PrivateKey | null) {
  if (!key)
    return ["short_answer", "extended_response", "spoken_response"].includes(
      f.type,
    );
  if (f.type !== key.type) return false;
  switch (key.type) {
    case "single_choice":
      return f.type === key.type && valid([key.option], f.options, false);
    case "multiple_choice":
      return f.type === key.type && valid(key.options, f.options, false);
    case "true_false":
    case "extended_response":
    case "short_answer":
      return true;
    case "ordering":
      return f.type === key.type && valid(key.sequence, f.items);
    case "matching":
      return (
        f.type === key.type &&
        valid(
          key.pairs.map((p) => p.left),
          f.left,
        ) &&
        valid(
          key.pairs.map((p) => p.right),
          f.right,
        )
      );
    case "fill_in_the_blank":
      return (
        f.type === key.type &&
        valid(
          key.blanks.map((b) => b.id),
          f.blanks,
        ) &&
        key.blanks.every(
          (b) => new Set(b.alternatives).size === b.alternatives.length,
        )
      );
  }
}
