import { expect, it } from "vitest";
import {
  assignmentReminder,
  privilegedReminder,
} from "@/server/application/notifications/reminders";
import {
  createOrganizationAssignment,
  publishOrganizationAssignment,
} from "@/server/modules/organizations";

const at = new Date("2026-12-28T12:00:00Z");
const hour = 3600000;
const dueAt = new Date(+at + 24 * hour);
const { assignment } = publishOrganizationAssignment(
  createOrganizationAssignment({
    id: "assignment",
    organizationId: "org",
    createdByUserId: "creator",
    title: "Practice",
    learnerUserIds: ["learner"],
    dueAt,
    resource: {
      module: "curriculum",
      owner: "platform",
      ownerId: null,
      resourceId: "course",
      versionId: "v1",
    },
    at,
  }),
  at,
);
const input = {
  assignment,
  at,
  deadlineSetAt: at,
  learnerUserId: "learner",
  cohortIdsForLearner: [],
  accessible: true,
  completed: false,
};

it("generates only eligible assignment reminders at the 24-hour boundary", () => {
  expect(assignmentReminder(input)?.deadline).toEqual(dueAt);
  expect(assignmentReminder({ ...input, completed: true })).toBeNull();
  expect(assignmentReminder({ ...input, accessible: false })).toBeNull();
  expect(assignmentReminder({ ...input, learnerUserId: "other" })).toBeNull();
  expect(
    assignmentReminder({ ...input, deadlineSetAt: new Date(+at + 1) }),
  ).toBeNull();
  expect(assignmentReminder({ ...input, at: dueAt })).toBeNull();
  expect(
    assignmentReminder({
      ...input,
      assignment: { ...assignment, status: "cancelled" },
    }),
  ).toBeNull();
});

it("checks current staff and grant status at the one-hour boundary", () => {
  const grant = {
    id: "grant",
    target: {
      learnerUserId: "learner-1",
      organizationId: null,
      resourceId: "attempt-1",
    },
    category: "B" as const,
    status: "active" as const,
    recipientUserId: "staff",
    requestedByUserId: "staff",
    approverUserId: "approver",
    approvalRequestId: "approval",
    caseId: null,
    reason: "support",
    grantedAt: at,
    expiresAt: new Date(+at + hour),
    revokedAt: null,
    revokedByUserId: null,
    revokedReason: null,
    revision: 1,
  };
  const request = { grant, at, activeStaff: true, caseStatus: null };
  expect(privilegedReminder(request)?.recipientUserId).toBe("staff");
  expect(privilegedReminder({ ...request, activeStaff: false })).toBeNull();
  expect(privilegedReminder({ ...request, at: grant.expiresAt })).toBeNull();
  expect(
    privilegedReminder({ ...request, grant: { ...grant, status: "revoked" } }),
  ).toBeNull();
  expect(
    privilegedReminder({
      ...request,
      grant: { ...grant, grantedAt: new Date(+at + 1) },
    }),
  ).toBeNull();
});
