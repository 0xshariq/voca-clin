import "server-only";
import type { ClientSession, Db } from "mongodb";
import {
  type ExternalReviewEvidence,
  type ReviewerDomain,
  type ReviewerQualification,
  verifiedSnapshot,
} from "../../../domain/review/reviewer-qualification";
export const qualificationCollection = "governance_reviewer_qualifications";
export const externalEvidenceCollection = "governance_external_review_evidence";
export class ReviewerQualificationMongoRepository {
  constructor(
    private readonly db: Db,
    private readonly session?: ClientSession,
  ) {}
  private get records() {
    return this.db.collection<ReviewerQualification & { _id: string }>(
      qualificationCollection,
    );
  }
  async list(staffId?: string) {
    return this.records
      .find(staffId ? { staffId } : {}, { session: this.session })
      .sort({ "history.at": -1 })
      .limit(100)
      .toArray();
  }
  async find(id: string) {
    return this.records.findOne({ _id: id }, { session: this.session });
  }
  async create(record: ReviewerQualification) {
    if (record.status !== "pending")
      throw new Error("Only pending qualifications can be created.");
    await this.records.insertOne(
      { ...record, _id: record.id },
      { session: this.session },
    );
  }
  async save(record: ReviewerQualification) {
    const result = await this.records.updateOne(
      {
        _id: record.id,
        revision: record.revision - 1,
        staffId: record.staffId,
      },
      {
        $set: {
          status: record.status,
          revision: record.revision,
          verifiedAt: record.verifiedAt,
          verifiedBy: record.verifiedBy,
          approvedBy: record.approvedBy,
          history: record.history,
          ...(record.status === "revoked"
            ? { reassessmentRequired: true }
            : {}),
        },
      },
      { session: this.session },
    );
    if (!result.modifiedCount) throw new Error("Qualification changed.");
  }
  async verify(
    staffId: string,
    domain: ReviewerDomain,
    at: Date,
    qualificationId?: string,
  ) {
    if (!this.session?.inTransaction())
      throw new Error("Review requires a transaction.");
    const record = await this.records.findOneAndUpdate(
      {
        staffId,
        ...(qualificationId ? { _id: qualificationId } : {}),
        domains: domain,
        status: "verified",
        supersededBy: { $exists: false },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: at } }],
      },
      { $set: { lastDecisionAt: at } },
      { session: this.session, returnDocument: "after" },
    );
    if (!record) throw new Error("No current qualification for this review.");
    return verifiedSnapshot(record, staffId, domain, at);
  }
  async supersede(
    previous: ReviewerQualification,
    next: ReviewerQualification,
  ) {
    const result = await this.records.updateOne(
      {
        _id: previous.id,
        revision: previous.revision,
        supersededBy: { $exists: false },
      },
      { $set: { supersededBy: next.id }, $inc: { revision: 1 } },
      { session: this.session },
    );
    if (!result.matchedCount) throw new Error("Predecessor changed");
  }
  async recordExternalEvidence(evidence: ExternalReviewEvidence) {
    await this.db
      .collection<ExternalReviewEvidence & { _id: string }>(
        externalEvidenceCollection,
      )
      .insertOne({ ...evidence, _id: evidence.id }, { session: this.session });
  }
}
