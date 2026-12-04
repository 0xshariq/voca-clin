import { describe, expect, it } from "vitest";
import { createOrganizationCohort } from "@/server/modules/organizations/domain/cohort/cohort";
import { createCohortMembership } from "@/server/modules/organizations/domain/cohort/cohort-membership";

describe("organization cohort foundations", () => {
  it("supports one learner belonging to multiple cohorts in a tenant", () => {
    const at = new Date("2026-12-04T12:00:00.000Z");
    const first = createCohortMembership({
      id: "relation-a",
      organizationId: "org-a",
      cohortId: "cohort-a",
      userId: "user-a",
      at,
    });
    const second = createCohortMembership({
      id: "relation-b",
      organizationId: "org-a",
      cohortId: "cohort-b",
      userId: "user-a",
      at,
    });
    expect(first.userId).toBe(second.userId);
    expect(first.cohortId).not.toBe(second.cohortId);
  });

  it("requires tenant, creator, and a valid cohort name", () => {
    expect(() =>
      createOrganizationCohort({
        id: "cohort",
        organizationId: "",
        name: "Group",
        createdByUserId: "user",
        at: new Date(),
      }),
    ).toThrow();
    expect(() =>
      createOrganizationCohort({
        id: "cohort",
        organizationId: "org",
        name: " ",
        createdByUserId: "user",
        at: new Date(),
      }),
    ).toThrow();
  });
});
