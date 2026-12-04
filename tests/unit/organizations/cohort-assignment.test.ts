import { describe, expect, it } from "vitest";
import { createOrganizationAssignment } from "@/server/modules/organizations/domain/assignment/organization-assignment";
import { createCohortMembership } from "@/server/modules/organizations/domain/cohort/cohort-membership";

describe("organization-owned cohort and assignment foundations", () => {
  it("keeps cohort enrolments as separate relationships scoped to the tenant", () => {
    const relation = createCohortMembership({
      id: "rel-1",
      organizationId: "org-1",
      cohortId: "cohort-1",
      userId: "user-1",
      at: new Date("2026-12-03T00:00:00Z"),
    });
    expect(relation).toMatchObject({
      organizationId: "org-1",
      cohortId: "cohort-1",
      userId: "user-1",
      removedAt: null,
    });
  });

  it("references a versioned resource and rejects another tenant's private resource", () => {
    const assignment = createOrganizationAssignment({
      id: "assignment-1",
      organizationId: "org-1",
      resource: {
        module: "curriculum",
        resourceId: "course-1",
        owner: "platform",
        ownerId: null,
        versionId: "version-3",
      },
      learnerUserIds: ["user-1", "user-1"],
      createdByUserId: "staff-1",
      at: new Date("2026-12-03T00:00:00Z"),
    });
    expect(assignment.learnerUserIds).toEqual(["user-1"]);
    const organizationOwned = createOrganizationAssignment({
      id: "assignment-organization-owned",
      organizationId: " org-1 ",
      resource: {
        module: "examinations",
        resourceId: "exam-2",
        owner: "organization",
        ownerId: "org-1",
        versionId: "version-2",
      },
      createdByUserId: "user-1",
      at: new Date("2026-12-03T00:00:00Z"),
    });
    expect(organizationOwned.resource.ownerId).toBe("org-1");
    expect(() =>
      createOrganizationAssignment({
        id: "assignment-2",
        organizationId: "org-1",
        resource: {
          module: "examinations",
          resourceId: "exam-1",
          owner: "organization",
          ownerId: "org-2",
          versionId: "version-1",
        },
        createdByUserId: "user-1",
        at: new Date("2026-12-03T00:00:00Z"),
      }),
    ).toThrow();
  });
});
