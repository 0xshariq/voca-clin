import { expect, it } from "vitest";
import { getRolePermissionCodes } from "@/server/modules/platform-operations/domain/staff-governance/permission-catalog";
import {
  appealWindowMs,
  createEnforcementDecision,
  createTrustSafetyAppeal,
} from "@/server/modules/trust-safety";
import { institutionApplicationSchema } from "@/shared/contracts/organizations/create-organization";

it("requires an adult authorized representative and an Indian institution", () => {
  const values = {
    name: "College",
    country: "IN",
    state: "Kerala",
    city: "Kochi",
    postalCode: "682001",
    institutionType: "College",
    representative: "Applicant",
    email: "work@example.org",
    designation: "Director",
    learnerRange: "50-100",
    declaration: "yes",
    adult: "yes",
    website: "",
    officialEmail: "",
  };
  expect(institutionApplicationSchema.safeParse(values).success).toBe(true);
  for (const invalid of [
    { adult: "" },
    { country: "US" },
    { declaration: "" },
    { postalCode: "000000" },
    { learnerRange: "99-12" },
    { website: "javascript:alert(1)" },
  ]) {
    expect(
      institutionApplicationSchema.safeParse({ ...values, ...invalid }).success,
    ).toBe(false);
  }
});

it("separates pilot authority, privacy processing and support triage", () => {
  const admin = getRolePermissionCodes("platform_administrator");
  const owner = getRolePermissionCodes("platform_owner");
  const support = getRolePermissionCodes("support_specialist");
  expect(admin).toContain("pilot.request");
  expect(admin).not.toContain("pilot.approve");
  expect(owner).toContain("pilot.approve");
  expect(owner).not.toContain("privacy.process");
  expect(support).toContain("privacy.triage");
  expect(support).not.toContain("privacy.process");
  expect(support).not.toContain("pilot.request");
});

it("uses the affected-party availability date for the appeal window", () => {
  const at = new Date("2026-12-29T00:00:00Z");
  const decision = createEnforcementDecision({
    id: "decision",
    caseId: "case",
    operation: "formal_warning",
    subjectReference: "learner",
    rationale: "Warning",
    decidedByUserId: "staff",
    decidedAt: new Date(at.getTime() - 1000),
    availableToAffectedPartyAt: at,
  });
  const appeal = (offset: number) =>
    createTrustSafetyAppeal({
      id: "appeal",
      decision,
      filedByKind: "learner",
      filedByReference: "learner",
      appealReason: "Review",
      filedAt: new Date(at.getTime() + offset),
    });
  expect(() => appeal(-1)).toThrow();
  expect(appeal(appealWindowMs).status).toBe("submitted");
  expect(() => appeal(appealWindowMs + 1)).toThrow();
});
