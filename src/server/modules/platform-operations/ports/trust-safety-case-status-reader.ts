/**
 * Minimal read contract used by privileged access revalidation. The Trust &
 * Safety module owns the case record; platform operations never mutates it.
 */
export interface TrustSafetyCaseStatusReader {
  getCaseContext(
    caseId: string,
    target: {
      learnerUserId: string;
      organizationId: string | null;
      resourceId: string;
    },
  ): Promise<{
    related: boolean;
    investigator: string | null;
    open: boolean;
  } | null>;
  getCaseStatus(caseId: string): Promise<"open" | "closed" | null>;
}
