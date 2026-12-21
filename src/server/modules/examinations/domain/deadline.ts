import type { Attempt } from "./attempt";
export type Loss = {
  reason: string;
  kind: "revocation" | "entitlement_expired";
  effective: number;
  actor: string | null;
  source: string;
};
export function resolveDeadline(
  a: Attempt,
  processed: number,
  loss: Loss | null,
): Attempt {
  if (a.status !== "active") return a;
  const base = { ...a, updated: processed, revision: a.revision + 1 };
  if (
    loss &&
    loss.effective <= processed &&
    (a.deadline === null || loss.effective <= a.deadline)
  )
    return { ...base, status: "frozen", loss, submitted: null };
  if (a.deadline !== null && processed >= a.deadline)
    return { ...base, status: "expired", submitted: a.deadline };
  return a;
}
