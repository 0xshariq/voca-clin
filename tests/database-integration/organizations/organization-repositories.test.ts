import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase6Migrations } from "@/server/application/composition/phase-6-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { createOrganizationCohort } from "@/server/modules/organizations/domain/cohort/cohort";
import { createOrganizationInvitation } from "@/server/modules/organizations/domain/invitation/organization-invitation";
import { createOrganizationMembership } from "@/server/modules/organizations/domain/membership/membership";
import { createOrganization } from "@/server/modules/organizations/domain/organization/organization";
import { AssignmentMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/assignment-mongo-repository";
import { CohortMembershipMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/cohort-membership-mongo-repository";
import { CohortMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/cohort-mongo-repository";
import { InvitationAcceptanceMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/invitation-acceptance-mongo-repository";
import { InvitationMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/invitation-mongo-repository";
import { MembershipMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/membership-mongo-repository";
import { OrganizationMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/organization-mongo-repository";
import { createMongoTestDatabase } from "../../helpers/mongodb-test-database";

let testDatabase:
  | Awaited<ReturnType<typeof createMongoTestDatabase>>
  | undefined;
function getDatabase() {
  if (!testDatabase) throw new Error("Test database is not initialized.");
  return testDatabase.database;
}
beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, phase6Migrations);
});
afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("Phase 6 organization repositories", () => {
  it("keeps cohort and assignment reads tenant-scoped and counts active memberships", async () => {
    const database = getDatabase();
    const cohorts = new CohortMongoRepository(database);
    const memberships = new MembershipMongoRepository(database);
    const cohort = createOrganizationCohort({
      id: new ObjectId().toHexString(),
      organizationId: "org-a",
      name: "Learner cohort",
      createdByUserId: "owner-a",
      at: new Date(),
    });
    await cohorts.create(cohort);
    await memberships.create(
      createOrganizationMembership({
        id: new ObjectId().toHexString(),
        organizationId: "org-a",
        userId: "learner-a",
        roles: ["learner"],
        joinedAt: new Date(),
      }),
    );
    await memberships.create(
      createOrganizationMembership({
        id: new ObjectId().toHexString(),
        organizationId: "org-b",
        userId: "learner-b",
        roles: ["learner"],
        joinedAt: new Date(),
      }),
    );
    const cohortMembers = new CohortMembershipMongoRepository(database);
    await cohortMembers.add({
      id: new ObjectId().toHexString(),
      organizationId: "org-a",
      cohortId: cohort.id,
      userId: "learner-a",
      enrolledAt: new Date(),
      removedAt: null,
    });
    expect(
      await cohorts.findByIdForTenant({
        organizationId: "org-b",
        cohortId: cohort.id,
      }),
    ).toBeNull();
    expect(
      await cohortMembers.listUsers({
        organizationId: "org-a",
        cohortId: cohort.id,
      }),
    ).toEqual(["learner-a"]);
    expect(
      await memberships.countAcceptedInOrganization({
        organizationId: "org-a",
      }),
    ).toBe(1);
    await cohortMembers.remove({
      organizationId: "org-a",
      cohortId: cohort.id,
      userId: "learner-a",
      at: new Date(),
    });
    expect(
      await cohortMembers.listUsers({
        organizationId: "org-a",
        cohortId: cohort.id,
      }),
    ).toEqual([]);
  });

  it("removes a member's cohort enrollments when tenant access is revoked", async () => {
    const database = getDatabase();
    const organizationId = new ObjectId().toHexString();
    await new OrganizationMongoRepository(database).create(
      createOrganization({
        id: organizationId,
        name: "Tenant cleanup",
        createdByUserId: "owner",
        createdAt: new Date(),
      }),
    );
    const memberships = new MembershipMongoRepository(database);
    await memberships.create(
      createOrganizationMembership({
        id: new ObjectId().toHexString(),
        organizationId,
        userId: "owner",
        roles: ["owner"],
        joinedAt: new Date(),
      }),
    );
    await memberships.create(
      createOrganizationMembership({
        id: new ObjectId().toHexString(),
        organizationId,
        userId: "learner",
        roles: ["learner"],
        joinedAt: new Date(),
      }),
    );
    const cohort = createOrganizationCohort({
      id: new ObjectId().toHexString(),
      organizationId,
      name: "Cohort",
      createdByUserId: "owner",
      at: new Date(),
    });
    await new CohortMongoRepository(database).create(cohort);
    const cohortMembers = new CohortMembershipMongoRepository(database);
    await cohortMembers.add({
      id: new ObjectId().toHexString(),
      organizationId,
      cohortId: cohort.id,
      userId: "learner",
      enrolledAt: new Date(),
      removedAt: null,
    });
    await memberships.removeFromOrganization({
      organizationId,
      userId: "learner",
      at: new Date(),
    });
    expect(
      await cohortMembers.listUsers({ organizationId, cohortId: cohort.id }),
    ).toEqual([]);
  });

  it("serializes concurrent owner removals and preserves one active owner", async () => {
    const database = getDatabase();
    const organizationId = new ObjectId().toHexString();
    await new OrganizationMongoRepository(database).create(
      createOrganization({
        id: organizationId,
        name: "Owner protection",
        createdByUserId: "owner-a",
        createdAt: new Date(),
      }),
    );
    const memberships = new MembershipMongoRepository(database);
    for (const userId of ["owner-a", "owner-b"]) {
      await memberships.create(
        createOrganizationMembership({
          id: new ObjectId().toHexString(),
          organizationId,
          userId,
          roles: ["owner"],
          joinedAt: new Date(),
        }),
      );
    }
    const attempts = await Promise.allSettled([
      memberships.removeFromOrganization({
        organizationId,
        userId: "owner-a",
        at: new Date(),
      }),
      memberships.removeFromOrganization({
        organizationId,
        userId: "owner-b",
        at: new Date(),
      }),
    ]);
    expect(
      attempts.filter(
        (attempt) => attempt.status === "fulfilled" && attempt.value,
      ),
    ).toHaveLength(1);
    expect(
      (await memberships.listForOrganization({ organizationId })).filter(
        (membership) => membership.roles.includes("owner"),
      ),
    ).toHaveLength(1);
  });

  it("does not exceed an explicitly configured capacity under concurrent invitation acceptance", async () => {
    const database = getDatabase();
    const organizationId = new ObjectId().toHexString();
    await new OrganizationMongoRepository(database).create(
      createOrganization({
        id: organizationId,
        name: "Capacity guard",
        createdByUserId: "owner",
        createdAt: new Date(),
      }),
    );
    await database
      .collection("organizations")
      .updateOne(
        { _id: new ObjectId(organizationId) },
        { $set: { maximumSeats: 2 } },
      );
    await new MembershipMongoRepository(database).create(
      createOrganizationMembership({
        id: new ObjectId().toHexString(),
        organizationId,
        userId: "owner",
        roles: ["owner"],
        joinedAt: new Date(),
      }),
    );
    const invitationWriter = new InvitationMongoRepository(database);
    const at = new Date();
    const invitations = ["one@example.test", "two@example.test"].map(
      (email, index) =>
        createOrganizationInvitation({
          id: new ObjectId().toHexString(),
          organizationId,
          email,
          roles: ["learner"],
          tokenDigest: `capacity-token-${index}`,
          createdByUserId: "owner",
          createdAt: at,
        }),
    );
    for (const invitation of invitations)
      await invitationWriter.create(invitation);
    const acceptance = new InvitationAcceptanceMongoRepository(database);
    const outcomes = await Promise.allSettled(
      invitations.map((invitation, index) =>
        acceptance.accept({
          tokenDigest: invitation.tokenDigest,
          verifiedEmails: [invitation.email],
          userId: `learner-${index}`,
          at: new Date(at.getTime() + 1000),
        }),
      ),
    );
    expect(
      outcomes.filter((outcome) => outcome.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      await new MembershipMongoRepository(database).countAcceptedInOrganization(
        { organizationId },
      ),
    ).toBe(2);
  });

  it("rejects assignment members and cohorts from another tenant", async () => {
    const database = getDatabase();
    const assignments = new AssignmentMongoRepository(database);
    const cohorts = new CohortMongoRepository(database);
    const cohort = createOrganizationCohort({
      id: new ObjectId().toHexString(),
      organizationId: "org-b",
      name: "Foreign cohort",
      createdByUserId: "owner-b",
      at: new Date(),
    });
    await cohorts.create(cohort);
    await expect(
      assignments.create({
        id: new ObjectId().toHexString(),
        organizationId: "org-a",
        resource: {
          module: "curriculum",
          resourceId: "course-a",
          owner: "platform",
          ownerId: null,
          versionId: "v1",
        },
        cohortIds: [cohort.id],
        learnerUserIds: [],
        createdByUserId: "owner-a",
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ).rejects.toThrow();
  });
});
