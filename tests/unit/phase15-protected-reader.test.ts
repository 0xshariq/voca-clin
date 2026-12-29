import { expect, it, vi } from "vitest";
import { readProtectedRecord } from "@/server/application/composition/protected-reader";

const fixture = vi.hoisted(() => ({
  audit: vi.fn(),
  deny: vi.fn(),
  find: vi.fn(async () => ({
    id: "learner",
    status: "active",
    secret: "hidden",
  })),
  report: vi.fn(),
  grant: {
    id: "grant",
    caseId: "case",
    category: "B",
    approverUserId: "reviewer",
    target: {
      learnerUserId: "learner",
      organizationId: null,
      resourceId: "learner",
    },
  },
}));
vi.mock("@/server/application/composition/staff-access", () => ({
  evaluateCurrentStaffAccess: async () => ({
    outcome: { status: "authorized", actor: { userId: "staff" } },
    staff: { roles: ["platform_administrator"] },
  }),
}));
vi.mock("@/server/application/composition/platform-operations", () => ({
  getPlatformOperationsRuntime: async () => ({
    privilegedAccess: { findGrantById: async () => fixture.grant },
    trustSafetyRepository: {
      findCaseById: async () => ({
        id: "case",
        status: "open",
        reportIds: ["report"],
        leadInvestigatorUserId: "investigator",
      }),
      findReportById: fixture.report,
    },
    identity: { unitOfWork: { findUser: fixture.find } },
    recordAudit: fixture.audit,
    recordProtectedDenial: fixture.deny,
  }),
}));
vi.mock("@/server/modules/platform-operations", () => ({
  authorizePrivilegedLearnerDataAccess: async () => ({ allowed: true }),
}));

it("denies unrelated cases before reading protected data and audits authorized projections", async () => {
  fixture.report.mockResolvedValue({
    subjectReference: "other",
    reporterOrganizationId: null,
  });
  expect(await readProtectedRecord("grant", false)).toBeNull();
  expect(fixture.find).not.toHaveBeenCalled();
  expect(fixture.deny).toHaveBeenCalledWith("staff", "grant", false);
  fixture.report.mockResolvedValue({
    subjectReference: "learner",
    reporterOrganizationId: null,
  });
  const view = await readProtectedRecord("grant", false);
  expect(JSON.parse(view ?? "")).toEqual({ id: "learner", status: "active" });
  expect(fixture.audit).toHaveBeenLastCalledWith(
    expect.objectContaining({ outcome: "success" }),
  );
  fixture.audit.mockRejectedValueOnce(new Error("Unavailable"));
  await expect(readProtectedRecord("grant", false)).rejects.toThrow(
    "Unavailable",
  );
});
