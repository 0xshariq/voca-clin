/**
 * Minimal read contract used by privileged access revalidation. The Trust &
 * Safety module owns the case record; platform operations never mutates it.
 */
export interface TrustSafetyCaseStatusReader {
  getCaseStatus(caseId: string): Promise<"open" | "closed" | null>;
}
