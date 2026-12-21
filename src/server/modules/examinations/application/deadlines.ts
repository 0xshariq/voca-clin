import type { Attempt } from "../domain/attempt";
import { type Loss, resolveDeadline } from "../domain/deadline";
import type { Repository } from "./engine";
export type LossReader = (a: Attempt, through: number) => Promise<Loss | null>;
export async function settle(
  repo: Repository,
  a: Attempt,
  loss: LossReader,
  at: number,
) {
  if (a.status !== "active") return a;
  const next = resolveDeadline(
    a,
    at,
    await loss(a, Math.min(at, a.deadline ?? at)),
  );
  if (next !== a) await repo.replace(next);
  return next;
}
export async function processDeadlines(
  candidates: Pick<Attempt, "id" | "learner" | "examId">[],
  process: (a: (typeof candidates)[number]) => Promise<void>,
) {
  const failed: string[] = [];
  for (const a of candidates) {
    try {
      await process(a);
    } catch {
      failed.push(a.id);
    }
  }
  return { checked: candidates.length, failed };
}
