import {
  noticeSources,
  pendingNotice,
} from "@/server/infrastructure/persistence/mongodb/notice-delivery";
import "server-only";

import type { ClientSession, Db, Document } from "mongodb";
import type { MongoMigration } from "@/server/infrastructure/persistence/mongodb/migration";
import type {
  EnforcementDecision,
  TrustSafetyAppeal,
  TrustSafetyCase,
  TrustSafetyReport,
} from "../../../domain/trust-safety";
import type { TrustSafetyRepository } from "../../../ports/trust-safety-repository";

export const trustSafetyReportsCollection = "vc_trust_safety_reports";
export const trustSafetyCasesCollection = noticeSources.investigation;
export const trustSafetyDecisionsCollection = "vc_trust_safety_decisions";
export const trustSafetyAppealsCollection = noticeSources.appeal;

type Stored<T> = Document & T & { _id: string };

export class TrustSafetyMongoRepository implements TrustSafetyRepository {
  constructor(
    private readonly database: Db,
    private readonly session?: ClientSession,
  ) {}

  private collection<T>(name: string) {
    return this.database.collection<Stored<T>>(name);
  }

  async insertReport(report: TrustSafetyReport): Promise<void> {
    await this.collection<TrustSafetyReport>(
      trustSafetyReportsCollection,
    ).insertOne({ ...report, _id: report.id }, { session: this.session });
  }

  async findReportById(id: string): Promise<TrustSafetyReport | null> {
    const document = await this.collection<TrustSafetyReport>(
      trustSafetyReportsCollection,
    ).findOne({ _id: id }, { session: this.session });
    return document ? toReport(document) : null;
  }

  async listReports(): Promise<readonly TrustSafetyReport[]> {
    const documents = await this.collection<TrustSafetyReport>(
      trustSafetyReportsCollection,
    )
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    return documents.map(toReport);
  }

  async saveReport(
    report: TrustSafetyReport,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<TrustSafetyReport>(
      trustSafetyReportsCollection,
    ).updateOne(
      { _id: report.id, revision: expectedRevision },
      {
        $set: {
          status: report.status,
          updatedAt: report.updatedAt,
          revision: report.revision,
        },
      },
    );
    return result.matchedCount === 1;
  }

  async insertCase(item: TrustSafetyCase): Promise<void> {
    await this.collection<TrustSafetyCase>(
      trustSafetyCasesCollection,
    ).insertOne({ ...item, _id: item.id });
  }

  async findCaseById(id: string): Promise<TrustSafetyCase | null> {
    const document = await this.collection<TrustSafetyCase>(
      trustSafetyCasesCollection,
    ).findOne({ _id: id }, { session: this.session });
    return document ? toCase(document) : null;
  }

  async listCases(): Promise<readonly TrustSafetyCase[]> {
    const documents = await this.collection<TrustSafetyCase>(
      trustSafetyCasesCollection,
    )
      .find({})
      .sort({ openedAt: -1 })
      .toArray();
    return documents.map(toCase);
  }

  async saveCase(
    item: TrustSafetyCase,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<TrustSafetyCase>(
      trustSafetyCasesCollection,
    ).updateOne(
      { _id: item.id, revision: expectedRevision },
      {
        $set: {
          status: item.status,
          leadInvestigatorUserId: item.leadInvestigatorUserId,
          ...(item.leadInvestigatorUserId &&
          item.history.at(-1)?.kind === "assigned"
            ? { notice: pendingNotice(item.revision) }
            : {}),
          closedAt: item.closedAt,
          evidenceReferences: item.evidenceReferences,
          communications: item.communications,
          history: item.history,
          revision: item.revision,
        },
      },
      { session: this.session },
    );
    return result.matchedCount === 1;
  }

  async insertDecision(decision: EnforcementDecision): Promise<void> {
    await this.collection<EnforcementDecision>(
      trustSafetyDecisionsCollection,
    ).insertOne({ ...decision, _id: decision.id }, { session: this.session });
  }

  async findDecisionById(id: string): Promise<EnforcementDecision | null> {
    const document = await this.collection<EnforcementDecision>(
      trustSafetyDecisionsCollection,
    ).findOne({ _id: id }, { session: this.session });
    return document ? toDecision(document) : null;
  }

  async listDecisions(): Promise<readonly EnforcementDecision[]> {
    const documents = await this.collection<EnforcementDecision>(
      trustSafetyDecisionsCollection,
    )
      .find({})
      .sort({ decidedAt: -1 })
      .toArray();
    return documents.map(toDecision);
  }

  async reportsFor(
    reporterUserId: string,
    reporterOrganizationId: string | null,
    supervisor: boolean,
  ) {
    return this.collection<TrustSafetyReport>(trustSafetyReportsCollection)
      .find({
        reporterOrganizationId,
        ...(supervisor && reporterOrganizationId ? {} : { reporterUserId }),
      })
      .sort({ createdAt: -1 })
      .toArray();
  }

  async decisionsFor(
    subjectReference: string,
    institution: boolean,
    now: Date,
  ) {
    const decisions = await this.collection<EnforcementDecision>(
      trustSafetyDecisionsCollection,
    )
      .find({
        $or: [
          {
            subjectReference,
            operation: { $ne: "examination_attempt_invalidation" },
          },
          {
            affectedLearnerId: subjectReference,
            operation: "examination_attempt_invalidation",
          },
        ],
        availableToAffectedPartyAt: { $lte: now },
        operation: {
          $in: institution
            ? ["organization_suspension", "organization_restoration"]
            : [
                "account_suspension",
                "account_restoration",
                "examination_attempt_invalidation",
                "formal_warning",
              ],
        },
      })
      .sort({ decidedAt: -1 })
      .toArray();
    const appeals = await this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    )
      .find({
        filedByReference: subjectReference,
        filedByKind: institution ? "institution_representative" : "learner",
        decisionId: { $in: decisions.map((item) => item.id) },
      })
      .toArray();
    return decisions.map((decision) => ({
      decision,
      appeal: appeals.find((item) => item.decisionId === decision.id),
    }));
  }

  async insertAppeal(appeal: TrustSafetyAppeal): Promise<void> {
    const collection = this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    );
    if (
      await collection.findOne(
        { decisionId: appeal.decisionId },
        { session: this.session },
      )
    )
      throw new Error("An appeal already exists.");
    await this.database
      .collection<{ _id: string }>("vc_trust_safety_appeal_claims")
      .insertOne({ _id: appeal.decisionId }, { session: this.session });
    await this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    ).insertOne({ ...appeal, _id: appeal.id }, { session: this.session });
  }

  async findAppealById(id: string): Promise<TrustSafetyAppeal | null> {
    const document = await this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    ).findOne({ _id: id }, { session: this.session });
    return document ? toAppeal(document) : null;
  }

  async listAppeals(): Promise<readonly TrustSafetyAppeal[]> {
    const documents = await this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    )
      .find({})
      .sort({ filedAt: -1 })
      .toArray();
    return documents.map(toAppeal);
  }

  async saveAppeal(
    appeal: TrustSafetyAppeal,
    expectedRevision: number,
  ): Promise<boolean> {
    const result = await this.collection<TrustSafetyAppeal>(
      trustSafetyAppealsCollection,
    ).updateOne(
      { _id: appeal.id, revision: expectedRevision },
      {
        $set: {
          status: appeal.status,
          outcome: appeal.outcome,
          ...(appeal.status === "decided"
            ? { notice: pendingNotice(appeal.revision) }
            : {}),
          outcomeExplanation: appeal.outcomeExplanation,
          decidedByUserId: appeal.decidedByUserId,
          decidedAt: appeal.decidedAt,
          remediationStatus: appeal.remediationStatus,
          revision: appeal.revision,
        },
      },
      { session: this.session },
    );
    return result.matchedCount === 1;
  }
}

function toReport(document: Stored<TrustSafetyReport>): TrustSafetyReport {
  return {
    id: document._id,
    category: document.category,
    source: document.source,
    reporterUserId: document.reporterUserId ?? null,
    reporterOrganizationId: document.reporterOrganizationId ?? null,
    recordedByUserId: document.recordedByUserId ?? null,
    subjectReference: document.subjectReference,
    summary: document.summary,
    status: document.status,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    revision: document.revision,
  };
}

function toCase(document: Stored<TrustSafetyCase>): TrustSafetyCase {
  return {
    id: document._id,
    reportIds: document.reportIds ?? [],
    categories: document.categories ?? [],
    title: document.title,
    status: document.status,
    leadInvestigatorUserId: document.leadInvestigatorUserId ?? null,
    openedByUserId: document.openedByUserId,
    openedAt: document.openedAt,
    closedAt: document.closedAt ?? null,
    evidenceReferences: document.evidenceReferences ?? [],
    communications: document.communications ?? [],
    history: document.history ?? [],
    revision: document.revision,
  };
}

function toDecision(
  document: Stored<EnforcementDecision>,
): EnforcementDecision {
  return {
    id: document._id,
    caseId: document.caseId,
    operation: document.operation,
    affectedLearnerId: document.affectedLearnerId,
    subjectReference: document.subjectReference,
    rationale: document.rationale,
    remedy: document.remedy ?? null,
    decidedByUserId: document.decidedByUserId,
    decidedAt: document.decidedAt,
    approvalRequestId: document.approvalRequestId ?? null,
    availableToAffectedPartyAt: document.availableToAffectedPartyAt,
  };
}

function toAppeal(document: Stored<TrustSafetyAppeal>): TrustSafetyAppeal {
  return {
    id: document._id,
    decisionId: document.decisionId,
    caseId: document.caseId,
    appealReason: document.appealReason,
    filedByKind: document.filedByKind,
    filedByReference: document.filedByReference,
    authenticatedAppellantId: document.authenticatedAppellantId,
    representativeUserId: document.representativeUserId,
    filedAt: document.filedAt,
    windowExpiresAt: document.windowExpiresAt,
    status: document.status,
    outcome: document.outcome ?? null,
    outcomeExplanation: document.outcomeExplanation ?? null,
    decidedByUserId: document.decidedByUserId ?? null,
    decidedAt: document.decidedAt ?? null,
    remediationStatus: document.remediationStatus ?? null,
    revision: document.revision,
  };
}

export const trustSafetyMigrations: readonly MongoMigration[] = [
  {
    version: "2026-12-28-trust-safety-001",
    description: "Add Trust & Safety report, case, decision and appeal indexes",
    async up(database) {
      await database
        .collection(trustSafetyReportsCollection)
        .createIndex(
          { status: 1, createdAt: -1 },
          { name: "trust_safety_report_status_recent" },
        );
      await database
        .collection(trustSafetyCasesCollection)
        .createIndex(
          { status: 1, openedAt: -1 },
          { name: "trust_safety_case_status_recent" },
        );
      await database
        .collection(trustSafetyCasesCollection)
        .createIndex(
          { leadInvestigatorUserId: 1 },
          { name: "trust_safety_case_investigator" },
        );
      await database
        .collection(trustSafetyDecisionsCollection)
        .createIndex(
          { caseId: 1, decidedAt: -1 },
          { name: "trust_safety_decision_case" },
        );
      await database
        .collection(trustSafetyAppealsCollection)
        .createIndex(
          { caseId: 1, filedAt: -1 },
          { name: "trust_safety_appeal_case" },
        );
    },
  },
];
