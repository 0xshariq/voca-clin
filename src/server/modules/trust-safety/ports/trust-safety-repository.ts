import type {
  EnforcementDecision,
  TrustSafetyAppeal,
  TrustSafetyCase,
  TrustSafetyReport,
} from "../domain/trust-safety";

export interface TrustSafetyRepository {
  insertReport(report: TrustSafetyReport): Promise<void>;
  findReportById(id: string): Promise<TrustSafetyReport | null>;
  listReports(): Promise<readonly TrustSafetyReport[]>;
  saveReport(
    report: TrustSafetyReport,
    expectedRevision: number,
  ): Promise<boolean>;

  insertCase(item: TrustSafetyCase): Promise<void>;
  findCaseById(id: string): Promise<TrustSafetyCase | null>;
  listCases(): Promise<readonly TrustSafetyCase[]>;
  saveCase(item: TrustSafetyCase, expectedRevision: number): Promise<boolean>;

  insertDecision(decision: EnforcementDecision): Promise<void>;
  findDecisionById(id: string): Promise<EnforcementDecision | null>;
  listDecisions(): Promise<readonly EnforcementDecision[]>;

  insertAppeal(appeal: TrustSafetyAppeal): Promise<void>;
  findAppealById(id: string): Promise<TrustSafetyAppeal | null>;
  listAppeals(): Promise<readonly TrustSafetyAppeal[]>;
  saveAppeal(
    appeal: TrustSafetyAppeal,
    expectedRevision: number,
  ): Promise<boolean>;
}
