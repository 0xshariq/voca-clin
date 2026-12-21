import type { Loss } from "./deadline";
export type Interval = {
  id: string;
  startsAt: Date;
  endsAt: Date | null;
  revokedAt: Date | null;
  actor?: string | null;
  reason?: string | null;
};
export type Eligibility = Interval & {
  learner: string;
  examId: string;
  version: string;
  provenance: string;
  issuedBy: string;
  issuedAt: Date;
};
export function coverage(
  records: Interval[],
  start: number,
  through: number,
  source: string,
): Loss | null {
  const periods = records
    .map((r) => ({
      ...r,
      from: Math.max(
        r.startsAt.getTime(),
        "issuedAt" in r && r.issuedAt instanceof Date
          ? r.issuedAt.getTime()
          : -Infinity,
      ),
      to: Math.min(
        r.endsAt?.getTime() ?? Infinity,
        r.revokedAt?.getTime() ?? Infinity,
      ),
    }))
    .sort((a, b) => a.from - b.from);
  let end = start;
  let last: (typeof periods)[number] | undefined;
  for (const period of periods) {
    if (period.from > end) break;
    if (period.to > end || (!last && period.to === start)) {
      last = period;
      end = period.to;
    }
    if (end > through) return null;
  }
  if (!last) throw new Error("Historical authorization cannot be verified");
  const revoked = last.revokedAt?.getTime() === end;
  return {
    effective: end,
    reason: last.reason ?? (revoked ? "Access revoked" : `${source} expired`),
    kind: revoked ? "revocation" : "entitlement_expired",
    actor: last.actor ?? null,
    source: `${source}:${last.id}`,
  };
}
export function eligibleAt(rows: Eligibility[], at: number) {
  return rows.some(
    (r) =>
      r.provenance &&
      r.issuedBy &&
      r.issuedAt.getTime() <= at &&
      r.startsAt.getTime() <= at &&
      (!r.endsAt || r.endsAt.getTime() > at) &&
      (!r.revokedAt || r.revokedAt.getTime() > at),
  );
}
