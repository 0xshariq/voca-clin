import { generateKeyPairSync } from "node:crypto";
import type { Db } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApplicationError } from "@/server/application/errors/application-error";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  type AuditAnchor,
  AuditCheckpointMongoRepository,
  AuditFindingMongoRepository,
  type AuditIntegrityIncidentOpener,
  AuditRecordMongoRepository,
  appendAuditRecord,
  assertAuditIntegrityOperational,
  Ed25519AuditCheckpointSigner,
  generateAuditCheckpoint,
  Sha256AuditIntegrityVerifier,
  scanForAutomaticReviewFlags,
  verifyAuditIntegrity,
} from "@/server/modules/audit-oversight";
import { auditRecordsCollection } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/audit-record-mongo-repository";
import { auditOversightMigrations } from "@/server/modules/audit-oversight/infrastructure/persistence/mongodb/migrations";
import {
  type ApprovalDependencies,
  ApprovalMongoRepository,
  acceptStaffInvitationByToken,
  assignStaffRoles,
  authorizePrivilegedLearnerDataAccess,
  createStaffInvitationForTarget,
  createStaffMember,
  decideApproval,
  decidePrivilegedLearnerDataAccess,
  executePrivilegedLearnerDataAccessGrant,
  grantIndividualCapability,
  invokeEmergencyAccess,
  type OperationsDependencies,
  OperationsMongoRepository,
  offboardStaffMember,
  type PrivilegedAccessDependencies,
  PrivilegedAccessMongoRepository,
  requestApproval,
  requestPrivilegedLearnerDataAccess,
  resolveStaffCapabilities,
  reviewEmergencyAccessById,
  revokeGrantById,
  revokePrivilegedAccessGrantById,
  type StaffGovernanceDependencies,
  StaffMongoRepository,
  StaticStaffPermissionCatalog,
  setStaffMemberStatus,
} from "@/server/modules/platform-operations";
import { platformOperationsMigrations } from "@/server/modules/platform-operations/infrastructure/persistence/mongodb/migrations";
import {
  addTrustSafetyCaseEvidence,
  assignTrustSafetyCaseToInvestigator,
  closeTrustSafetyCase,
  createTrustSafetyCaseStatusReader,
  decideTrustSafetyAppealById,
  fileTrustSafetyAppeal,
  openTrustSafetyCaseFromReport,
  recordTrustSafetyEnforcementDecision,
  submitTrustSafetyReport,
  type TrustSafetyDependencies,
  TrustSafetyMongoRepository,
  triageTrustSafetyReport,
} from "@/server/modules/trust-safety";
import { trustSafetyMigrations } from "@/server/modules/trust-safety/infrastructure/persistence/mongodb/trust-safety-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let database: Db;
let closeTestDatabase: (() => Promise<void>) | undefined;

const start = new Date("2026-12-28T10:00:00.000Z");

beforeEach(async () => {
  const testDatabase = await createMongoTestDatabase();
  database = testDatabase.database;
  closeTestDatabase = testDatabase.close;
  await runMigrations(database, [
    ...platformOperationsMigrations,
    ...auditOversightMigrations,
    ...trustSafetyMigrations,
  ]);
});

afterEach(async () => {
  await closeTestDatabase?.();
  closeTestDatabase = undefined;
});

function createRuntime() {
  const clock = { now: new Date(start.getTime()) };
  const now = () => new Date(clock.now.getTime());
  const staff = new StaffMongoRepository(database);
  const catalog = new StaticStaffPermissionCatalog();
  const approvals = new ApprovalMongoRepository(database);
  const privilegedAccess = new PrivilegedAccessMongoRepository(database);
  const operations = new OperationsMongoRepository(database);
  const trustSafety = new TrustSafetyMongoRepository(database);
  const sessionRevoker = {
    revokeAllForStaff: async () => "unavailable" as const,
  };
  const staffDeps: StaffGovernanceDependencies = {
    repository: staff,
    catalog,
    approvals,
    sessionRevoker,
    now,
  };
  const approvalDeps: ApprovalDependencies = {
    approvals,
    staff,
    catalog,
    now,
  };
  const privilegedDeps: PrivilegedAccessDependencies = {
    repository: privilegedAccess,
    approvals,
    staff,
    catalog,
    caseStatusReader: createTrustSafetyCaseStatusReader(trustSafety),
    now,
  };
  const trustSafetyDeps: TrustSafetyDependencies = {
    repository: trustSafety,
    approvals,
    staff,
    catalog,
    now,
  };
  const operationsDeps: OperationsDependencies = {
    repository: operations,
    approvals,
    staff,
    catalog,
    now,
  };
  return {
    clock,
    now,
    staff,
    catalog,
    approvals,
    privilegedAccess,
    operations,
    trustSafety,
    staffDeps,
    approvalDeps,
    privilegedDeps,
    trustSafetyDeps,
    operationsDeps,
  };
}

async function seedStaff(
  runtime: ReturnType<typeof createRuntime>,
  userId: string,
  roles: Parameters<typeof createStaffMember>[0]["roles"],
) {
  const member = createStaffMember({
    id: `staff-${userId}`,
    userId,
    status: "active",
    roles,
    createdAt: start,
    updatedAt: start,
  });
  await runtime.staff.insertStaffMember(member);
  return member;
}

describe("Phase 14A staff governance workflow", () => {
  it("activates single-use invitations only for the intended verified identity", async () => {
    const runtime = createRuntime();
    await seedStaff(runtime, "po-1", ["platform_owner"]);

    const { invitation, token } = await createStaffInvitationForTarget(
      {
        intendedEmail: "new.clinician@example.org",
        roles: ["support_specialist"],
        reason: "Support cover",
        actorUserId: "po-1",
      },
      runtime.staffDeps,
    );
    expect(invitation.status).toBe("pending");

    await expect(
      acceptStaffInvitationByToken(
        { token, verifiedEmail: "someone.else@example.org", userId: "user-x" },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const accepted = await acceptStaffInvitationByToken(
      {
        token,
        verifiedEmail: "New.Clinician@Example.org",
        userId: "user-new",
      },
      runtime.staffDeps,
    );
    expect(accepted.staffMember.status).toBe("active");
    expect(accepted.staffMember.roles).toEqual(["support_specialist"]);

    await expect(
      acceptStaffInvitationByToken(
        {
          token,
          verifiedEmail: "new.clinician@example.org",
          userId: "user-new",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(
      createStaffInvitationForTarget(
        {
          intendedEmail: "second.owner@example.org",
          roles: ["platform_owner"],
          reason: "Attempt by admin",
          actorUserId: "user-new",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires independent approval for protected Owner/Admin role changes", async () => {
    const runtime = createRuntime();
    await seedStaff(runtime, "po-1", ["platform_owner"]);
    await seedStaff(runtime, "po-2", ["platform_owner"]);
    await seedStaff(runtime, "pa-1", ["platform_administrator"]);
    const support = await seedStaff(runtime, "ss-1", ["support_specialist"]);

    const updated = await assignStaffRoles(
      {
        staffId: support.id,
        roles: ["support_specialist", "operations_analyst"],
        reason: "Operational reporting support",
        actorUserId: "pa-1",
      },
      runtime.staffDeps,
    );
    expect(updated.roles).toContain("operations_analyst");

    await expect(
      assignStaffRoles(
        {
          staffId: support.id,
          roles: ["platform_administrator"],
          reason: "Attempted escalation",
          actorUserId: "pa-1",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      assignStaffRoles(
        {
          staffId: "staff-po-1",
          roles: ["platform_owner"],
          reason: "Self change",
          actorUserId: "po-1",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const nextRoles = ["platform_administrator"];
    const payload = {
      staffId: support.id,
      staffUserId: support.userId,
      previousRoles: [...updated.roles].sort(),
      nextRoles: [...nextRoles].sort(),
      reason: "Approved promotion",
    };
    const request = await requestApproval(
      {
        actionType: "staff_owner_admin_change",
        summary: "Grant Platform Admin",
        reason: "Approved promotion",
        targetType: "staff_member",
        targetId: support.id,
        targetVersion: null,
        scope: "staff-roles",
        payload,
        requesterUserId: "po-1",
        subjectUserIds: [support.userId],
      },
      runtime.approvalDeps,
    );

    await expect(
      decideApproval(
        {
          requestId: request.id,
          decision: "approved",
          approverUserId: "pa-1",
        },
        runtime.approvalDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      decideApproval(
        {
          requestId: request.id,
          decision: "approved",
          approverUserId: "po-1",
        },
        runtime.approvalDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await decideApproval(
      {
        requestId: request.id,
        decision: "approved",
        approverUserId: "po-2",
        note: "Independent approval",
      },
      runtime.approvalDeps,
    );

    const session = database.client.startSession();
    try {
      await expect(
        session.withTransaction(async () => {
          await assignStaffRoles(
            {
              staffId: support.id,
              roles: nextRoles as never,
              reason: "Approved promotion",
              actorUserId: "po-1",
              approvalRequestId: request.id,
            },
            {
              ...runtime.staffDeps,
              repository: new StaffMongoRepository(database, session),
              approvals: new ApprovalMongoRepository(database, session),
            },
          );
          throw new Error("Audit unavailable");
        }),
      ).rejects.toThrow("Audit unavailable");
    } finally {
      await session.endSession();
    }
    expect((await runtime.staff.findStaffById(support.id))?.roles).toEqual(
      updated.roles,
    );
    expect((await runtime.approvals.findById(request.id))?.status).toBe(
      "approved",
    );
    const promoted = await assignStaffRoles(
      {
        staffId: support.id,
        roles: nextRoles as never,
        reason: "Approved promotion",
        actorUserId: "po-1",
        approvalRequestId: request.id,
      },
      runtime.staffDeps,
    );
    expect(promoted.roles).toEqual(["platform_administrator"]);
    const executed = await runtime.approvals.findById(request.id);
    expect(executed?.status).toBe("executed");

    await expect(
      assignStaffRoles(
        {
          staffId: support.id,
          roles: ["support_specialist"],
          reason: "Replay",
          actorUserId: "po-1",
          approvalRequestId: request.id,
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("bounds individual grants, rejects protected capabilities and preserves history on offboarding", async () => {
    const runtime = createRuntime();
    await seedStaff(runtime, "po-1", ["platform_owner"]);
    await seedStaff(runtime, "pa-1", ["platform_administrator"]);
    const support = await seedStaff(runtime, "ss-1", ["support_specialist"]);

    const expiresAt = new Date(
      runtime.now().getTime() + 7 * 24 * 60 * 60 * 1000,
    );
    const grant = await grantIndividualCapability(
      {
        targetUserId: "ss-1",
        code: "audit.read",
        scope: "platform",
        reason: "Oversight support",
        expiresAt,
        actorUserId: "pa-1",
      },
      runtime.staffDeps,
    );
    const resolved = await resolveStaffCapabilities("ss-1", {
      staff: runtime.staff,
      catalog: runtime.catalog,
      at: runtime.now(),
    });
    expect(resolved.capabilityCodes).toContain("audit.read");

    await expect(
      grantIndividualCapability(
        {
          targetUserId: "ss-1",
          code: "staff.manage",
          scope: "platform",
          reason: "Attempt",
          expiresAt,
          actorUserId: "pa-1",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      grantIndividualCapability(
        {
          targetUserId: "pa-1",
          code: "audit.read",
          scope: "platform",
          reason: "Self grant",
          expiresAt,
          actorUserId: "pa-1",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const offboarded = await offboardStaffMember(
      { staffId: support.id, reason: "Role ended", actorUserId: "pa-1" },
      runtime.staffDeps,
    );
    expect(offboarded.staffMember.status).toBe("revoked");
    expect(offboarded.staffMember.roles).toEqual([]);
    expect(offboarded.revokedGrants).toEqual([grant.id]);
    const preserved = await runtime.staff.findStaffById(support.id);
    expect(preserved?.status).toBe("revoked");

    const afterOffboarding = await resolveStaffCapabilities("ss-1", {
      staff: runtime.staff,
      catalog: runtime.catalog,
      at: runtime.now(),
    });
    expect(afterOffboarding.capabilityCodes).toEqual([]);

    await expect(
      offboardStaffMember(
        { staffId: "staff-pa-1", reason: "Self offboard", actorUserId: "pa-1" },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      setStaffMemberStatus(
        {
          staffId: "staff-pa-1",
          status: "suspended",
          reason: "Self",
          actorUserId: "pa-1",
        },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      revokeGrantById(
        { grantId: "missing", reason: "Cleanup", actorUserId: "pa-1" },
        runtime.staffDeps,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("Phase 14A privileged access, emergency access and Trust & Safety", () => {
  it("runs the dual-approval privileged access flow with revalidation and emergency review", async () => {
    const runtime = createRuntime();
    await seedStaff(runtime, "po-1", ["platform_owner"]);
    await seedStaff(runtime, "pa-1", ["platform_administrator"]);
    await seedStaff(runtime, "tso-1", ["trust_safety_officer"]);
    await seedStaff(runtime, "tso-2", ["trust_safety_officer"]);
    await seedStaff(runtime, "ss-2", ["support_specialist"]);
    await seedStaff(runtime, "aud-1", ["auditor"]);

    const report = await submitTrustSafetyReport(
      {
        category: "examination_integrity",
        source: "learner",
        reporterUserId: "learner-1",
        subjectReference: "attempt-1",
        summary: "Concern about an attempt",
      },
      runtime.trustSafetyDeps,
    );
    await triageTrustSafetyReport(
      { reportId: report.id, decision: "accept", actorUserId: "tso-1" },
      runtime.trustSafetyDeps,
    );
    const caseItem = await openTrustSafetyCaseFromReport(
      {
        reportId: report.id,
        title: "Examination integrity review",
        actorUserId: "tso-1",
      },
      runtime.trustSafetyDeps,
    );

    await expect(
      requestPrivilegedLearnerDataAccess(
        {
          requestedByUserId: "ss-2",
          recipientUserId: "tso-2",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "C",
          caseId: null,
          durationMs: 60 * 60 * 1000,
          reason: "Support request without case",
        },
        runtime.privilegedDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      requestPrivilegedLearnerDataAccess(
        {
          requestedByUserId: "tso-1",
          recipientUserId: "tso-2",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "F",
          caseId: caseItem.id,
          durationMs: 60 * 60 * 1000,
          reason: "Not available",
        },
        runtime.privilegedDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const target = {
      learnerUserId: "learner-1",
      organizationId: null,
      resourceId: "attempt-1",
    };
    const access = {
      requestedByUserId: "tso-1",
      recipientUserId: "tso-2",
      target,
      category: "C" as const,
      caseId: caseItem.id,
      durationMs: 3600000,
      reason: "Case investigation support",
    };
    for (const unrelated of [
      { ...target, organizationId: "other" },
      { ...target, learnerUserId: "other" },
      { ...target, resourceId: "other" },
    ]) {
      await expect(
        requestPrivilegedLearnerDataAccess(
          { ...access, target: unrelated },
          runtime.privilegedDeps,
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    await expect(
      requestPrivilegedLearnerDataAccess(
        { ...access, requestedByUserId: "ss-2" },
        runtime.privilegedDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const { request } = await requestPrivilegedLearnerDataAccess(
      access,
      runtime.privilegedDeps,
    );
    const reader = runtime.privilegedDeps.caseStatusReader;
    if (!reader) throw new Error("Case reader required");
    const changed = {
      ...runtime.privilegedDeps,
      caseStatusReader: {
        ...reader,
        getCaseContext: async () => ({
          related: true,
          open: true,
          investigator: "pa-1",
        }),
      },
    };
    await expect(
      decidePrivilegedLearnerDataAccess(
        { requestId: request.id, approverUserId: "pa-1", decision: "approved" },
        changed,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await runtime.approvals.findById(request.id))?.status).toBe(
      "pending",
    );
    await expect(
      decidePrivilegedLearnerDataAccess(
        {
          requestId: request.id,
          decision: "approved",
          approverUserId: "tso-1",
        },
        runtime.privilegedDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await decidePrivilegedLearnerDataAccess(
      {
        requestId: request.id,
        decision: "approved",
        approverUserId: "pa-1",
      },
      runtime.privilegedDeps,
    );
    await expect(
      executePrivilegedLearnerDataAccessGrant(
        { approvalRequestId: request.id, executorUserId: "pa-1" },
        changed,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const grant = await executePrivilegedLearnerDataAccessGrant(
      { approvalRequestId: request.id, executorUserId: "tso-1" },
      runtime.privilegedDeps,
    );
    expect(grant.recipientUserId).toBe("tso-2");

    await expect(
      authorizePrivilegedLearnerDataAccess(
        {
          grantId: grant.id,
          actorUserId: "tso-2",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "C",
          operation: "view",
        },
        runtime.privilegedDeps,
      ),
    ).resolves.toEqual({ allowed: true, reason: "allowed" });
    await expect(
      authorizePrivilegedLearnerDataAccess(
        {
          grantId: grant.id,
          actorUserId: "tso-1",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "C",
          operation: "view",
        },
        runtime.privilegedDeps,
      ),
    ).resolves.toEqual({ allowed: false, reason: "recipient-mismatch" });
    await expect(
      authorizePrivilegedLearnerDataAccess(
        {
          grantId: grant.id,
          actorUserId: "tso-2",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "C",
          operation: "export",
        },
        runtime.privilegedDeps,
      ),
    ).resolves.toEqual({ allowed: false, reason: "operation-prohibited" });

    await revokePrivilegedAccessGrantById(
      {
        grantId: grant.id,
        revokedByUserId: "po-1",
        reason: "No longer needed",
      },
      runtime.privilegedDeps,
    );
    await expect(
      authorizePrivilegedLearnerDataAccess(
        {
          grantId: grant.id,
          actorUserId: "tso-2",
          target: {
            learnerUserId: "learner-1",
            organizationId: null,
            resourceId: "attempt-1",
          },
          category: "C",
          operation: "view",
        },
        runtime.privilegedDeps,
      ),
    ).resolves.toEqual({ allowed: false, reason: "revoked" });

    const emergency = await invokeEmergencyAccess(
      {
        invokerUserId: "tso-1",
        recipientUserId: "pa-1",
        target: {
          learnerUserId: "learner-1",
          organizationId: null,
          resourceId: "attempt-1",
        },
        category: "B",
        caseId: null,
        durationMs: 60 * 60 * 1000,
        reason: "Account identifier lookup during incident",
        scope: "Minimum account identifiers only",
      },
      runtime.privilegedDeps,
    );
    await expect(
      reviewEmergencyAccessById(
        {
          grantId: emergency.id,
          reviewerUserId: "tso-1",
          decision: "upheld",
          notes: "Self review",
        },
        runtime.privilegedDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const reviewed = await reviewEmergencyAccessById(
      {
        grantId: emergency.id,
        reviewerUserId: "aud-1",
        decision: "upheld",
        notes: "Independent retrospective review completed",
      },
      runtime.privilegedDeps,
    );
    expect(reviewed.retrospectiveReview.status).toBe("completed");
  });

  it("preserves case history, requires approval for high-impact enforcement and handles the appeal window", async () => {
    const runtime = createRuntime();
    await seedStaff(runtime, "po-1", ["platform_owner"]);
    await seedStaff(runtime, "tso-1", ["trust_safety_officer"]);
    await seedStaff(runtime, "tso-2", ["trust_safety_officer"]);

    const report = await submitTrustSafetyReport(
      {
        category: "fraud_impersonation",
        source: "learner",
        reporterUserId: "learner-1",
        subjectReference: "user-9",
        summary: "Impersonation concern",
      },
      runtime.trustSafetyDeps,
    );
    await triageTrustSafetyReport(
      { reportId: report.id, decision: "accept", actorUserId: "tso-1" },
      runtime.trustSafetyDeps,
    );
    const caseItem = await openTrustSafetyCaseFromReport(
      {
        reportId: report.id,
        title: "Impersonation investigation",
        actorUserId: "tso-1",
      },
      runtime.trustSafetyDeps,
    );
    const assigned = await assignTrustSafetyCaseToInvestigator(
      {
        caseId: caseItem.id,
        investigatorUserId: "tso-2",
        actorUserId: "tso-1",
      },
      runtime.trustSafetyDeps,
    );
    const withEvidence = await addTrustSafetyCaseEvidence(
      {
        caseId: assigned.id,
        description: "Account reference metadata",
        recordType: "internal_user",
        recordId: "user-9",
        provenance: "Identity module reference",
        actorUserId: "tso-2",
      },
      runtime.trustSafetyDeps,
    );
    expect(withEvidence.evidenceReferences).toHaveLength(1);

    await expect(
      recordTrustSafetyEnforcementDecision(
        {
          caseId: caseItem.id,
          operation: "account_suspension",
          subjectReference: "user-9",
          rationale: "Substantiated impersonation",
          actorUserId: "tso-1",
        },
        runtime.trustSafetyDeps,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const { decision } = await recordTrustSafetyEnforcementDecision(
      {
        caseId: caseItem.id,
        operation: "formal_warning",
        subjectReference: "user-9",
        rationale: "Recorded warning after review",
        actorUserId: "tso-1",
      },
      runtime.trustSafetyDeps,
    );

    runtime.clock.now = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    const appeal = await fileTrustSafetyAppeal(
      {
        decisionId: decision.id,
        appealReason: "Identity was misattributed",
        filedByKind: "learner",
        filedByReference: "user-9",
      },
      runtime.trustSafetyDeps,
    );
    await expect(
      closeTrustSafetyCase(
        { caseId: caseItem.id, actorUserId: "po-1" },
        runtime.trustSafetyDeps,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    await expect(
      decideTrustSafetyAppealById(
        {
          appealId: appeal.id,
          reviewerUserId: "tso-1",
          outcome: "overturned",
          explanation: "Self review",
          remediationStatus: "pending",
        },
        runtime.trustSafetyDeps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const decided = await decideTrustSafetyAppealById(
      {
        appealId: appeal.id,
        reviewerUserId: "po-1",
        outcome: "modified",
        explanation: "Warning adjusted after independent review",
        remediationStatus: "applied",
      },
      runtime.trustSafetyDeps,
    );
    expect(decided.outcome).toBe("modified");
    expect(decided.remediationStatus).toBe("pending");
    const closed = await closeTrustSafetyCase(
      { caseId: caseItem.id, actorUserId: "po-1" },
      runtime.trustSafetyDeps,
    );
    expect(closed.status).toBe("closed");
    expect(closed.history.length).toBeGreaterThanOrEqual(4);
  });
});

describe("Phase 14A audit integrity operations", () => {
  it("signs checkpoints, verifies anchors, raises review flags and fails closed on tampering", async () => {
    const runtime = createRuntime();
    const records = new AuditRecordMongoRepository(
      database,
      new Sha256AuditIntegrityVerifier(),
    );
    const checkpoints = new AuditCheckpointMongoRepository(database);
    const findings = new AuditFindingMongoRepository(database);
    const keys = generateKeyPairSync("ed25519");
    const signer = new Ed25519AuditCheckpointSigner({
      activeKeyId: "key-1",
      keys: [
        {
          keyId: "key-1",
          publicKeyPem: keys.publicKey.export({
            type: "spki",
            format: "pem",
          }) as string,
          privateKeyPem: keys.privateKey.export({
            type: "pkcs8",
            format: "pem",
          }) as string,
        },
      ],
    });
    const anchorStore = new Map<string, AuditAnchor>();
    const anchors = {
      async write(anchor: AuditAnchor) {
        if (anchorStore.has(anchor.checkpointId)) {
          throw new Error("Anchor already exists");
        }
        anchorStore.set(anchor.checkpointId, anchor);
      },
      async readLatest() {
        const values = [...anchorStore.values()];
        return values.at(-1) ?? null;
      },
      async readByCheckpointId(checkpointId: string) {
        return anchorStore.get(checkpointId) ?? null;
      },
    };
    const escalatedIncidents: string[] = [];
    const incidentOpener: AuditIntegrityIncidentOpener = {
      async openIntegrityIncident(input) {
        escalatedIncidents.push(input.id);
      },
    };
    const integrityDeps = {
      records,
      checkpoints,
      findings,
      chainVerifier: new Sha256AuditIntegrityVerifier(),
      signer,
      signatureVerifier: signer,
      anchors,
      incidentOpener,
      now: runtime.now,
    };

    const actorRecords = [
      {
        actorId: "po-1",
        action: "emergency_access.invoked",
        outcome: "success" as const,
        reason: "Emergency access invoked",
      },
      {
        actorId: "pa-1",
        action: "privileged_access.granted",
        outcome: "success" as const,
        reason:
          "Privileged learner-data access granted: Category C, view only.",
      },
      {
        actorId: "intruder-1",
        action: "privileged_access.denied",
        outcome: "denied" as const,
        reason: "Denied attempt 1",
      },
      {
        actorId: "intruder-1",
        action: "privileged_access.denied",
        outcome: "denied" as const,
        reason: "Denied attempt 2",
      },
      {
        actorId: "intruder-1",
        action: "privileged_access.denied",
        outcome: "denied" as const,
        reason: "Denied attempt 3",
      },
      {
        actorId: "po-1",
        action: "staff.role.protected-changed",
        outcome: "success" as const,
        reason: "Staff roles set to platform_administrator.",
      },
    ];
    for (const [index, record] of actorRecords.entries()) {
      await appendAuditRecord(
        {
          actorId: record.actorId,
          actorKind: "user",
          action: record.action,
          resourceType: "test_resource",
          resourceId: `resource-${index + 1}`,
          outcome: record.outcome,
          reason: record.reason,
        },
        { repository: records, now: () => runtime.now() },
      );
    }

    const checkpoint = await generateAuditCheckpoint(integrityDeps);
    expect(checkpoint.throughSequence).toBe(actorRecords.length);
    await expect(generateAuditCheckpoint(integrityDeps)).resolves.toMatchObject(
      { id: checkpoint.id },
    );

    const baseline = await verifyAuditIntegrity(integrityDeps);
    expect(baseline.valid).toBe(true);
    expect(baseline.lastVerifiedSequence).toBe(actorRecords.length);

    const flags = await scanForAutomaticReviewFlags(
      { fromSequence: 1 },
      { records, findings, now: runtime.now },
    );
    const triggers = new Set(flags.map((flag) => flag.trigger));
    expect(triggers).toEqual(
      new Set([
        "emergency-access",
        "privileged-category-grant",
        "repeated-denied-privileged-access",
        "owner-admin-role-change",
      ]),
    );
    const secondScan = await scanForAutomaticReviewFlags(
      { fromSequence: 1 },
      { records, findings, now: runtime.now },
    );
    expect(secondScan).toEqual([]);

    // Missing anchor is detected.
    anchorStore.delete(checkpoint.id);
    const missingAnchor = await verifyAuditIntegrity(integrityDeps);
    expect(missingAnchor.valid).toBe(false);
    expect(missingAnchor.failures.map((failure) => failure.code)).toContain(
      "anchor-missing",
    );
    expect(escalatedIncidents).toEqual([]);

    await expect(
      assertAuditIntegrityOperational(integrityDeps),
    ).rejects.toBeInstanceOf(ApplicationError);
    expect(escalatedIncidents.length).toBe(1);
    const integrityFindings = (await findings.listFindings()).filter(
      (finding) => finding.source === "integrity-failure",
    );
    expect(integrityFindings.length).toBe(1);
    const integrityFlags = (await findings.listReviewFlags()).filter(
      (flag) => flag.trigger === "audit-integrity-failure",
    );
    expect(integrityFlags.length).toBe(1);

    // Tampering with stored audit history invalidates the hash chain.
    await database
      .collection(auditRecordsCollection)
      .updateOne({ sequence: 1 }, { $set: { reason: "Altered reason" } });
    const tampered = await verifyAuditIntegrity(integrityDeps);
    expect(tampered.valid).toBe(false);
    expect(tampered.failures.map((failure) => failure.code)).toContain(
      "chain-invalid",
    );
  });
});
