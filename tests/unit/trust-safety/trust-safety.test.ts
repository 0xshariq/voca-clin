import { describe, expect, it } from "vitest";
import {
  addTrustSafetyEvidenceReference,
  assignTrustSafetyCase,
  createEnforcementDecision,
  createTrustSafetyAppeal,
  createTrustSafetyCase,
  createTrustSafetyReport,
  decideTrustSafetyAppeal,
  recordTrustSafetyCommunication,
  TrustSafetyInvariantError,
} from "@/server/modules/trust-safety/domain/trust-safety";

const now = new Date("2026-12-28T10:00:00.000Z");
const hour = 60 * 60 * 1000;

describe("Trust & Safety report intake", () => {
  it("requires an authenticated reporter and never accepts anonymous reports", () => {
    expect(() =>
      createTrustSafetyReport({
        id: "report-1",
        category: "harassment_abuse",
        source: "learner",
        subjectReference: "user-1",
        summary: "Reported conduct",
        createdAt: now,
      }),
    ).toThrow(TrustSafetyInvariantError);
    expect(() =>
      createTrustSafetyReport({
        id: "report-2",
        category: "other",
        source: "staff_recorded",
        subjectReference: "user-1",
        summary: "Received by phone",
        createdAt: now,
      }),
    ).toThrow("staff member recording");
    expect(
      createTrustSafetyReport({
        id: "report-3",
        category: "examination_integrity",
        source: "institution_user",
        reporterUserId: "inst-user-1",
        reporterOrganizationId: "org-1",
        subjectReference: "attempt-1",
        summary: "Suspicious behaviour",
        createdAt: now,
      }).status,
    ).toBe("received");
  });
});

describe("Trust & Safety case lifecycle", () => {
  const caseItem = createTrustSafetyCase({
    id: "case-1",
    reportIds: ["report-3"],
    categories: ["examination_integrity"],
    title: "Examination integrity review",
    openedByUserId: "tso-1",
    openedAt: now,
  });

  it("keeps evidence to metadata references and append-only history", () => {
    const assigned = assignTrustSafetyCase(caseItem, {
      at: now,
      actorUserId: "tso-1",
      investigatorUserId: "tso-2",
    });
    const withEvidence = addTrustSafetyEvidenceReference(assigned, {
      id: "evidence-1",
      description: "Attempt timing metadata reference",
      recordType: "examination_attempt",
      recordId: "attempt-1",
      provenance: "Recorded by the examination module",
      recordedByUserId: "tso-2",
      at: now,
    });
    expect(withEvidence.status).toBe("investigating");
    expect(withEvidence.evidenceReferences).toHaveLength(1);
    expect(withEvidence.history.map((entry) => entry.kind)).toEqual([
      "opened",
      "assigned",
      "evidence-added",
    ]);
    expect(() =>
      addTrustSafetyEvidenceReference(withEvidence, {
        id: "evidence-2",
        description: "Bad reference",
        recordType: "not a record",
        recordId: "attempt-1",
        provenance: "Manual",
        recordedByUserId: "tso-2",
        at: now,
      }),
    ).toThrow("authorized application record");
  });

  it("records communications without claiming external delivery", () => {
    const withCommunication = recordTrustSafetyCommunication(caseItem, {
      id: "comm-1",
      direction: "external",
      channel: "email",
      summary: "Outcome explained to the affected learner",
      recipientReference: "learner-1",
      occurredAt: now,
      recordedByUserId: "tso-1",
      at: now,
    });
    expect(withCommunication.communications[0]?.deliveryStatus).toBe(
      "recorded-only",
    );
  });

  it("requires independent approval for high-impact enforcement and preserves appeals", () => {
    expect(() =>
      createEnforcementDecision({
        id: "decision-1",
        caseId: "case-1",
        operation: "account_suspension",
        subjectReference: "learner-1",
        rationale: "Serious misconduct",
        decidedByUserId: "tso-1",
        decidedAt: now,
      }),
    ).toThrow("independent approval");
    const decision = createEnforcementDecision({
      id: "decision-1",
      caseId: "case-1",
      operation: "account_suspension",
      subjectReference: "learner-1",
      rationale: "Serious misconduct",
      decidedByUserId: "tso-1",
      decidedAt: now,
      approvalRequestId: "approval-1",
    });
    expect(decision.availableToAffectedPartyAt).toEqual(now);

    const appeal = createTrustSafetyAppeal({
      id: "appeal-1",
      decision,
      appealReason: "Context misunderstood",
      filedByKind: "learner",
      filedByReference: "learner-1",
      filedAt: new Date(now.getTime() + 14 * 24 * hour),
    });
    expect(appeal.windowExpiresAt.getTime()).toBe(
      now.getTime() + 14 * 24 * hour,
    );
    expect(() =>
      createTrustSafetyAppeal({
        id: "appeal-2",
        decision,
        appealReason: "Too late",
        filedByKind: "learner",
        filedByReference: "learner-1",
        filedAt: new Date(now.getTime() + 14 * 24 * hour + 1),
      }),
    ).toThrow("appeal window");

    expect(() =>
      decideTrustSafetyAppeal(appeal, {
        at: new Date(now.getTime() + 20 * 24 * hour),
        reviewerUserId: "tso-1",
        outcome: "overturned",
        explanation: "Reconsidered",
        originalDecisionOwnerUserId: "tso-1",
        remediationStatus: "pending",
      }),
    ).toThrow("independent");
    const decided = decideTrustSafetyAppeal(appeal, {
      at: new Date(now.getTime() + 20 * 24 * hour),
      reviewerUserId: "po-1",
      outcome: "modified",
      explanation: "Sanction reduced",
      originalDecisionOwnerUserId: "tso-1",
      conflictedUserIds: ["tso-2"],
      remediationStatus: "pending",
    });
    expect(decided.status).toBe("decided");
    expect(decided.outcome).toBe("modified");
  });
});
