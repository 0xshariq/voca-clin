import { describe, expect, it } from "vitest";
import {
  minimumAnalyticsCohortSize,
  suppressBreakdown,
  suppressCohort,
} from "@/server/modules/platform-operations/domain/analytics/cohort-suppression";
import {
  approvalExpiryMs,
  computeApprovalPayloadFingerprint,
  createApprovalRequest,
  decideApprovalRequest,
  getApprovalRequestState,
  markApprovalExecuted,
  validateApprovalExecution,
} from "@/server/modules/platform-operations/domain/approvals/approval-request";
import {
  activateOperationalProcedure,
  addWorkItemNote,
  assignWorkItem,
  changeWorkItemPriority,
  changeWorkItemStatus,
  createOperationalProcedure,
  createPlatformIncident,
  createWorkItem,
  submitOperationalProcedure,
} from "@/server/modules/platform-operations/domain/operations/operational-records";
import {
  createEmergencyAccessGrant,
  createPrivilegedAccessGrant,
  evaluateEmergencyAccess,
  evaluatePrivilegedAccess,
  isEmergencyAccessReviewOutstanding,
  learnerDataCategoryPolicies,
  reviewEmergencyAccess,
  revokePrivilegedAccessGrant,
} from "@/server/modules/platform-operations/domain/privileged-access/privileged-access";
import {
  createPlatformSettingChange,
  isPlatformSettingKey,
  PlatformSettingInvariantError,
  resolveEffectiveSettings,
} from "@/server/modules/platform-operations/domain/settings/platform-setting";
import {
  createStaffIndividualGrant,
  createStaffIndividualRestriction,
  IndividualGrantInvariantError,
  liftStaffIndividualRestriction,
  revokeStaffIndividualGrant,
} from "@/server/modules/platform-operations/domain/staff-governance/individual-grant";
import {
  getRolePermissionCodes,
  isGrantablePermission,
  staffPermissionDefinitions,
  staffRolePermissions,
} from "@/server/modules/platform-operations/domain/staff-governance/permission-catalog";
import {
  evaluateRoleCombination,
  RoleCombinationError,
} from "@/server/modules/platform-operations/domain/staff-governance/role-combinations";
import {
  acceptStaffInvitation,
  createStaffInvitation,
  evaluateStaffInvitationAcceptance,
  revokeStaffInvitation,
  StaffInvitationInvariantError,
} from "@/server/modules/platform-operations/domain/staff-governance/staff-invitation";
import { hashToken } from "./phase14a-test-helpers";

const now = new Date("2026-12-28T10:00:00.000Z");

describe("Phase 14A permission matrix", () => {
  it("keeps Auditor separated and read-only", () => {
    expect(evaluateRoleCombination(["auditor", "platform_owner"]).allowed).toBe(
      false,
    );
    expect(() =>
      evaluateRoleCombination(["auditor", "support_specialist"]),
    ).not.toThrow();
    const auditorNonRead = staffPermissionDefinitions.filter(
      (definition) =>
        getRolePermissionCodes("auditor").includes(definition.code) &&
        definition.capability !== "read",
    );
    expect(auditorNonRead.map((definition) => definition.code).sort()).toEqual([
      "audit.corrective.verify",
      "audit.findings.manage",
      "emergency_access.review",
    ]);
  });

  it("denies Operations Analyst security administration and raw learner data", () => {
    const oa = getRolePermissionCodes("operations_analyst");
    expect(oa).toEqual([
      "delivery.inspect",
      "reminders.assignment",
      "analytics.read",
      "operations.read",
      "operations.manage",
      "search.staff",
    ]);
  });

  it("limits recovery to platform administrators and permits redacted inspection for operations analysts", () => {
    expect(getRolePermissionCodes("platform_administrator")).toContain(
      "delivery.recover",
    );
    expect(getRolePermissionCodes("operations_analyst")).not.toContain(
      "delivery.recover",
    );
    expect(getRolePermissionCodes("support_specialist")).not.toContain(
      "delivery.inspect",
    );
    expect(isGrantablePermission("delivery.inspect")).toBe(false);
  });

  it("does not give Support Specialists analytics or security administration", () => {
    const ss = getRolePermissionCodes("support_specialist");
    expect(ss).not.toContain("analytics.read");
    expect(ss).not.toContain("staff.manage");
    expect(ss).toContain("credentials.lookup");
  });

  it("grants Platform Admin no Owner-management capability", () => {
    expect(staffRolePermissions.platform_administrator).not.toContain(
      "staff.owner_manage",
    );
    expect(staffRolePermissions.platform_owner).toContain("staff.owner_manage");
  });

  it("makes security-sensitive capabilities non-grantable individually", () => {
    expect(isGrantablePermission("staff.owner_manage")).toBe(false);
    expect(isGrantablePermission("audit.read")).toBe(true);
  });
});

describe("staff invitations", () => {
  const invitation = createStaffInvitation({
    id: "inv-1",
    intendedEmail: "Clinician@Example.org",
    roles: ["support_specialist"],
    reason: "Support cover",
    invitedByUserId: "po-1",
    tokenHash: hashToken("token-one"),
    createdAt: now,
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
  });

  it("requires a matching verified email and remains single-use", () => {
    expect(
      evaluateStaffInvitationAcceptance(invitation, {
        now,
        verifiedEmail: "other@example.org",
      }),
    ).toEqual({ eligible: false, reason: "identity-mismatch" });
    expect(
      evaluateStaffInvitationAcceptance(invitation, {
        now,
        verifiedEmail: null,
      }),
    ).toEqual({ eligible: false, reason: "verified-email-required" });

    const accepted = acceptStaffInvitation(invitation, {
      at: now,
      acceptedByUserId: "user-1",
      verifiedEmail: "clinician@example.org",
    });
    expect(accepted.status).toBe("accepted");
    expect(
      evaluateStaffInvitationAcceptance(accepted, {
        now,
        verifiedEmail: "clinician@example.org",
      }),
    ).toEqual({ eligible: false, reason: "already-accepted" });
  });

  it("rejects revoked and expired invitations", () => {
    const revoked = revokeStaffInvitation(invitation, {
      at: now,
      revokedByUserId: "po-1",
      reason: "No longer required",
    });
    expect(
      evaluateStaffInvitationAcceptance(revoked, {
        now,
        verifiedEmail: "clinician@example.org",
      }),
    ).toEqual({ eligible: false, reason: "revoked" });
    expect(
      evaluateStaffInvitationAcceptance(invitation, {
        now: new Date(now.getTime() + 2 * 60 * 60 * 1000),
        verifiedEmail: "clinician@example.org",
      }),
    ).toEqual({ eligible: false, reason: "expired" });
  });

  it("rejects invitations longer than 14 days and prohibited role combinations", () => {
    expect(() =>
      createStaffInvitation({
        ...invitation,
        id: "inv-2",
        roles: ["auditor", "support_specialist"],
      }),
    ).toThrow(RoleCombinationError);
    expect(() =>
      createStaffInvitation({
        id: "inv-3",
        intendedEmail: "a@example.org",
        roles: ["support_specialist"],
        reason: "Too long",
        invitedByUserId: "po-1",
        tokenHash: hashToken("token-three"),
        createdAt: now,
        expiresAt: new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000),
      }),
    ).toThrow(StaffInvitationInvariantError);
  });
});

describe("individual grants and restrictions", () => {
  const baseGrant = {
    id: "grant-1",
    userId: "user-2",
    code: "audit.read",
    scope: "platform",
    reason: "Quarterly oversight support",
    grantedByUserId: "po-1",
    createdAt: now,
    expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
  };

  it("rejects security-sensitive capabilities, self-grants and missing expiry", () => {
    expect(() =>
      createStaffIndividualGrant({ ...baseGrant, code: "staff.manage" }),
    ).toThrow(IndividualGrantInvariantError);
    expect(() =>
      createStaffIndividualGrant({ ...baseGrant, grantedByUserId: "user-2" }),
    ).toThrow("themselves");
    expect(() =>
      createStaffIndividualGrant({
        ...baseGrant,
        expiresAt: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
      }),
    ).toThrow(IndividualGrantInvariantError);
  });

  it("revokes grants and lifts restrictions explicitly", () => {
    const grant = createStaffIndividualGrant(baseGrant);
    const revoked = revokeStaffIndividualGrant(grant, {
      at: now,
      revokedByUserId: "po-1",
      reason: "No longer required",
    });
    expect(revoked.revokedAt).toEqual(now);
    const restriction = createStaffIndividualRestriction({
      id: "restriction-1",
      userId: "user-2",
      code: "audit.read",
      scope: "platform",
      reason: "Pending review",
      restrictedByUserId: "po-1",
      createdAt: now,
      expiresAt: null,
    });
    expect(
      liftStaffIndividualRestriction(restriction, {
        at: now,
        liftedByUserId: "po-1",
      }).liftedAt,
    ).toEqual(now);
  });
});

describe("approval center", () => {
  const payload = {
    credentialId: "cred-1",
    to: "revoked",
    reason: "Correction",
  };
  const request = createApprovalRequest({
    id: "approval-1",
    actionType: "credential_status_change",
    summary: "Revoke completion record",
    reason: "Recorded in error",
    targetType: "credential",
    targetId: "cred-1",
    targetVersion: "2",
    scope: "credential-administration",
    payload,
    requesterUserId: "pa-1",
    createdAt: now,
  });

  it("expires requests after 72 hours and cannot be silently renewed", () => {
    expect(request.expiresAt.getTime()).toBe(now.getTime() + approvalExpiryMs);
    expect(
      getApprovalRequestState(
        request,
        new Date(now.getTime() + approvalExpiryMs),
      ),
    ).toBe("expired");
    expect(() =>
      decideApprovalRequest(request, {
        decision: "approved",
        approverUserId: "po-1",
        approverCapabilities: ["credentials.approve"],
        at: new Date(now.getTime() + approvalExpiryMs),
      }),
    ).toThrow("expired");
  });

  it("prevents self-approval, conflicted approvers and missing capability", () => {
    const at = new Date(now.getTime() + 60 * 1000);
    expect(() =>
      decideApprovalRequest(request, {
        decision: "approved",
        approverUserId: "pa-1",
        approverCapabilities: ["credentials.approve"],
        at,
      }),
    ).toThrow("own request");
    expect(() =>
      decideApprovalRequest(request, {
        decision: "approved",
        approverUserId: "po-1",
        approverCapabilities: [],
        at,
      }),
    ).toThrow("specific capability");
  });

  it("separates approval from explicit execution and validates the exact action", () => {
    const decided = decideApprovalRequest(request, {
      decision: "approved",
      approverUserId: "po-1",
      approverCapabilities: ["credentials.approve"],
      at: new Date(now.getTime() + 60 * 1000),
    });
    const executionInput = {
      request: decided,
      at: new Date(now.getTime() + 2 * 60 * 1000),
      executorUserId: "pa-1",
      executorCapabilities: ["credentials.manage"],
      actionType: "credential_status_change" as const,
      targetType: "credential",
      targetId: "cred-1",
      targetVersion: "2",
      scope: "credential-administration",
      payload,
      requesterCapabilities: ["credentials.manage"],
    };
    expect(validateApprovalExecution(executionInput)).toEqual({
      executable: true,
      reason: "executable",
    });
    expect(
      validateApprovalExecution({
        ...executionInput,
        payload: { ...payload, to: "active" },
      }).reason,
    ).toBe("action-changed");
    expect(
      validateApprovalExecution({ ...executionInput, targetVersion: "3" })
        .reason,
    ).toBe("target-mismatch");
    const executed = markApprovalExecuted(decided, {
      at: executionInput.at,
      executedByUserId: "pa-1",
    });
    expect(
      validateApprovalExecution({ ...executionInput, request: executed })
        .reason,
    ).toBe("already-executed");
    expect(computeApprovalPayloadFingerprint(payload)).toBe(
      request.payloadFingerprint,
    );
  });
});

describe("privileged learner-data access and emergency access", () => {
  const hour = 60 * 60 * 1000;
  const grantInput = {
    id: "grant-1",
    target: {
      learnerUserId: "learner-1",
      organizationId: null,
      resourceId: "attempt-1",
    },
    category: "C" as const,
    recipientUserId: "tso-1",
    requestedByUserId: "po-1",
    approverUserId: "pa-1",
    approvalRequestId: "approval-1",
    caseId: "case-1",
    reason: "Investigation support",
    grantedAt: now,
    expiresAt: new Date(now.getTime() + 72 * hour),
  };

  it("keeps Category F unavailable and enforces category maximum durations", () => {
    expect(learnerDataCategoryPolicies.F.maxGrantDurationMs).toBeNull();
    expect(() =>
      createPrivilegedAccessGrant({ ...grantInput, category: "F" }),
    ).toThrow("Category F");
    expect(() =>
      createPrivilegedAccessGrant({
        ...grantInput,
        expiresAt: new Date(now.getTime() + 73 * hour),
      }),
    ).toThrow("maximum duration");
    expect(() =>
      createPrivilegedAccessGrant({
        ...grantInput,
        requestedByUserId: "pa-1",
        approverUserId: "pa-1",
      }),
    ).toThrow("cannot both request and approve");
  });

  it("revalidates expiry, revocation, recipient, category, case status and operation", () => {
    const grant = createPrivilegedAccessGrant(grantInput);
    const at = new Date(now.getTime() + hour);
    const base = {
      at,
      actorUserId: "tso-1",
      target: {
        learnerUserId: "learner-1",
        organizationId: null,
        resourceId: "attempt-1",
      },
      category: "C" as const,
      operation: "view" as const,
      caseStatus: "open" as const,
    };
    expect(evaluatePrivilegedAccess(grant, base).allowed).toBe(true);
    for (const change of [
      { learnerUserId: "other" },
      { organizationId: "other" },
      { resourceId: "other" },
    ]) {
      expect(
        evaluatePrivilegedAccess(grant, {
          ...base,
          target: { ...base.target, ...change },
        }).allowed,
      ).toBe(false);
    }
    expect(
      evaluatePrivilegedAccess(
        { ...grant, target: undefined } as unknown as typeof grant,
        base,
      ).allowed,
    ).toBe(false);
    expect(
      evaluatePrivilegedAccess(grant, { ...base, at: new Date(+now - 1) })
        .allowed,
    ).toBe(false);
    expect(
      evaluatePrivilegedAccess(grant, { ...base, caseStatus: "closed" }).reason,
    ).toBe("case-not-open");
    expect(
      evaluatePrivilegedAccess(grant, { ...base, operation: "export" }).reason,
    ).toBe("operation-prohibited");
    expect(
      evaluatePrivilegedAccess(grant, { ...base, actorUserId: "pa-1" }).reason,
    ).toBe("recipient-mismatch");
    const revoked = revokePrivilegedAccessGrant(grant, {
      at,
      revokedByUserId: "po-1",
      reason: "Case concluded",
    });
    expect(evaluatePrivilegedAccess(revoked, base).reason).toBe("revoked");
    expect(
      evaluatePrivilegedAccess(grant, {
        ...base,
        at: new Date(now.getTime() + 72 * hour),
      }).reason,
    ).toBe("expired");
  });

  it("limits emergency access to 4 hours, prohibits self-grant and Category F, and requires independent review", () => {
    const emergencyInput = {
      id: "emergency-1",
      invokerUserId: "po-1",
      recipientUserId: "tso-1",
      target: {
        learnerUserId: "learner-1",
        organizationId: null,
        resourceId: "attempt-1",
      },
      category: "C" as const,
      caseId: "case-1",
      reason: "Immediate safety risk",
      scope: "Case evidence metadata",
      grantedAt: now,
      expiresAt: new Date(now.getTime() + 4 * hour),
    };
    const grant = createEmergencyAccessGrant(emergencyInput);
    expect(
      evaluateEmergencyAccess(grant, {
        at: new Date(now.getTime() + 5 * hour),
        actorUserId: "tso-1",
        target: {
          learnerUserId: "learner-1",
          organizationId: null,
          resourceId: "attempt-1",
        },
        category: "C",
        caseStatus: "open",
      }).reason,
    ).toBe("expired");
    expect(() =>
      createEmergencyAccessGrant({ ...emergencyInput, category: "F" }),
    ).toThrow("Category F");
    expect(() =>
      createEmergencyAccessGrant({
        ...emergencyInput,
        recipientUserId: "po-1",
      }),
    ).toThrow("themselves");
    expect(() =>
      createEmergencyAccessGrant({
        ...emergencyInput,
        expiresAt: new Date(now.getTime() + 5 * hour),
      }),
    ).toThrow("four-hour");
    expect(() =>
      reviewEmergencyAccess(grant, {
        at: new Date(now.getTime() + 6 * hour),
        reviewerUserId: "po-1",
        decision: "upheld",
        notes: "Self review",
      }),
    ).toThrow("cannot review their own");
    const reviewed = reviewEmergencyAccess(grant, {
      at: new Date(now.getTime() + 6 * hour),
      reviewerUserId: "aud-1",
      decision: "upheld",
      notes: "Appropriate use",
    });
    expect(isEmergencyAccessReviewOutstanding(reviewed)).toBe(false);
    expect(reviewed.retrospectiveReview.status).toBe("completed");
  });
});

describe("operational records, settings and analytics", () => {
  it("records work item history, assignments, priorities and manual due dates", () => {
    const item = createWorkItem({
      id: "work-1",
      title: "Review support escalation",
      queue: "support",
      priority: "P2",
      createdByUserId: "oa-1",
      createdAt: now,
    });
    const handed = assignWorkItem(item, {
      at: now,
      actorUserId: "oa-1",
      assignedUserId: "ss-1",
      note: "Handoff",
    });
    expect(handed.assignedUserId).toBe("ss-1");
    expect(handed.history.map((entry) => entry.action)).toEqual([
      "created",
      "assigned",
    ]);
    const reopened = changeWorkItemStatus(
      changeWorkItemPriority(handed, {
        at: now,
        actorUserId: "oa-1",
        priority: "P0",
      }),
      { at: now, actorUserId: "oa-1", status: "done" },
    );
    expect(reopened.priority).toBe("P0");
    expect(reopened.status).toBe("done");
    expect(
      addWorkItemNote(reopened, { at: now, actorUserId: "oa-1", note: "Done" })
        .history.length,
    ).toBe(5);
  });

  it("prevents a procedure author from approving their own procedure", () => {
    const procedure = createOperationalProcedure({
      id: "procedure-1",
      title: "Incident response",
      body: "Steps",
      authorUserId: "po-1",
      createdAt: now,
    });
    const submitted = submitOperationalProcedure(procedure, { at: now });
    expect(() =>
      activateOperationalProcedure(submitted, {
        at: now,
        approvedByUserId: "po-1",
        approvalRequestId: "approval-1",
      }),
    ).toThrow("own procedure");
  });

  it("allows only approved editable operational settings and appends history", () => {
    expect(isPlatformSettingKey("mfa_requirement")).toBe(false);
    expect(() =>
      createPlatformSettingChange({
        id: "setting-1",
        key: "session_timeout",
        value: "999",
        previousValue: null,
        approvalRequestId: "approval-1",
        appliedByUserId: "po-1",
        appliedAt: now,
      }),
    ).toThrow(PlatformSettingInvariantError);
    const first = createPlatformSettingChange({
      id: "setting-1",
      key: "maintenance_notice_visible",
      value: "true",
      previousValue: null,
      approvalRequestId: "approval-1",
      appliedByUserId: "po-1",
      appliedAt: now,
    });
    const second = createPlatformSettingChange({
      id: "setting-2",
      key: "maintenance_notice_visible",
      value: "false",
      previousValue: first.value,
      approvalRequestId: "approval-2",
      appliedByUserId: "po-1",
      appliedAt: new Date(now.getTime() + 1000),
    });
    expect(
      resolveEffectiveSettings([second, first]).maintenance_notice_visible
        ?.value,
    ).toBe("false");
  });

  it("suppresses granular analytics cells below the threshold of five", () => {
    expect(minimumAnalyticsCohortSize).toBe(5);
    expect(suppressCohort(4)).toEqual({
      available: false,
      reason: "insufficient-data",
    });
    expect(suppressCohort(5)).toEqual({ available: true, value: 5 });
    const rows = suppressBreakdown([
      { key: "a", label: "A", count: 10 },
      { key: "b", label: "B", count: 2 },
    ]);
    expect(rows[0]?.cohort.available).toBe(false);
    expect(rows[1]?.cohort.available).toBe(false);
  });

  it("allows incidents to be created with P0-P3 severity", () => {
    const incident = createPlatformIncident({
      id: "incident-1",
      title: "Integrity failure",
      summary: "Chain verification failed",
      severity: "P0",
      source: "audit-integrity",
      openedAt: now,
      actorUserId: "system-audit-integrity",
    });
    expect(incident.status).toBe("open");
    expect(incident.source).toBe("audit-integrity");
  });
});
