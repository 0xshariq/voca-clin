import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase13Migrations } from "@/server/application/composition/phase-13-migrations";
import { mongoMigrationCollectionName } from "@/server/infrastructure/persistence/mongodb/migration";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import { institutionParticipationStore } from "@/server/modules/examinations";
import {
  createOrganization,
  createOrganizationAssignment,
  createOrganizationCohort,
  createOrganizationMembership,
  LastOrganizationOwnerError,
  publishOrganizationAssignment,
  updatePublishedOrganizationAssignment,
} from "@/server/modules/organizations";
import {
  AssignmentMongoRepository,
  organizationAssignmentsCollectionName,
} from "@/server/modules/organizations/infrastructure/persistence/mongodb/assignment-mongo-repository";
import { CohortMongoRepository } from "@/server/modules/organizations/infrastructure/persistence/mongodb/cohort-mongo-repository";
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

const at = new Date("2026-12-27T06:00:00.000Z");
const organizationId = new ObjectId().toHexString();

beforeEach(async () => {
  testDatabase = await createMongoTestDatabase();
  await runMigrations(testDatabase.database, phase13Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

async function seedOrganization() {
  await new OrganizationMongoRepository(getDatabase()).create(
    createOrganization({
      id: organizationId,
      name: "Tenant",
      createdByUserId: "owner-1",
      createdAt: at,
    }),
  );
  const memberships = new MembershipMongoRepository(getDatabase());
  await memberships.create(
    createOrganizationMembership({
      id: new ObjectId().toHexString(),
      organizationId,
      userId: "owner-1",
      roles: ["owner"],
      joinedAt: at,
    }),
  );
  await memberships.create(
    createOrganizationMembership({
      id: new ObjectId().toHexString(),
      organizationId,
      userId: "owner-2",
      roles: ["owner"],
      joinedAt: at,
    }),
  );
  await memberships.create(
    createOrganizationMembership({
      id: new ObjectId().toHexString(),
      organizationId,
      userId: "learner-1",
      roles: ["learner"],
      joinedAt: at,
    }),
  );
  const cohort = createOrganizationCohort({
    id: new ObjectId().toHexString(),
    organizationId,
    name: "Cohort",
    createdByUserId: "owner-1",
    at,
  });
  await new CohortMongoRepository(getDatabase()).create(cohort);
  return { memberships, cohort };
}

describe("Phase 13 migrations", () => {
  it("are repeatable and normalize legacy active assignments non-destructively", async () => {
    const database = getDatabase();
    const legacyId = new ObjectId();
    await database.collection(organizationAssignmentsCollectionName).insertOne({
      _id: legacyId,
      organizationId,
      resource: {
        module: "curriculum",
        resourceId: "course-a",
        owner: "platform",
        ownerId: null,
        versionId: "1",
      },
      cohortIds: [],
      learnerUserIds: ["legacy-learner"],
      createdByUserId: "owner-1",
      status: "active",
      createdAt: at,
      updatedAt: at,
    });
    // Re-apply the lifecycle normalization migration over pre-existing records.
    await database
      .collection(mongoMigrationCollectionName)
      .deleteOne({ version: "2026-12-27-organizations-004" });
    const applied = await runMigrations(database, phase13Migrations);
    expect(applied.applied).toEqual(["2026-12-27-organizations-004"]);
    const second = await runMigrations(database, phase13Migrations);
    expect(second.applied).toEqual([]);
    const stored = await database
      .collection(organizationAssignmentsCollectionName)
      .findOne({ _id: legacyId });
    expect(stored).toMatchObject({
      status: "published",
      revision: 0,
      title: "",
    });
    expect(stored?.learnerUserIds).toEqual(["legacy-learner"]);
    const assignment = await new AssignmentMongoRepository(
      database,
    ).findByIdForTenant({
      organizationId,
      assignmentId: legacyId.toHexString(),
    });
    expect(assignment?.status).toBe("published");
  });
});

describe("Phase 13 assignment persistence", () => {
  it("guards lifecycle transitions with revisions and keeps tenant isolation", async () => {
    const { cohort } = await seedOrganization();
    const assignments = new AssignmentMongoRepository(getDatabase());
    const draft = createOrganizationAssignment({
      id: new ObjectId().toHexString(),
      organizationId,
      title: "Term",
      resource: {
        module: "curriculum",
        resourceId: "course-a",
        owner: "platform",
        ownerId: null,
        versionId: "1",
      },
      cohortIds: [cohort.id],
      createdByUserId: "owner-1",
      at,
    });
    await assignments.create(draft);
    expect(
      await assignments.listForTenant({
        organizationId: new ObjectId().toHexString(),
      }),
    ).toEqual([]);
    const published = publishOrganizationAssignment(draft, at).assignment;
    expect(
      await assignments.updateForTenant({
        assignment: published,
        expectedRevision: 99,
        requiredStatus: "draft",
      }),
    ).toBe(false);
    expect(
      await assignments.updateForTenant({
        assignment: published,
        expectedRevision: 0,
        requiredStatus: "draft",
      }),
    ).toBe(true);
    const edited = updatePublishedOrganizationAssignment(published, {
      title: "Term updated",
      cohortIds: [],
      at,
    });
    // Repository preserves recipients validation for published records.
    await expect(
      assignments.updateForTenant({
        assignment: edited.assignment,
        expectedRevision: published.revision,
        requiredStatus: "published",
      }),
    ).rejects.toThrow(/at least one recipient/);
    const updated = updatePublishedOrganizationAssignment(published, {
      title: "Term updated",
      at,
    });
    expect(
      await assignments.updateForTenant({
        assignment: updated.assignment,
        expectedRevision: published.revision,
        requiredStatus: "published",
      }),
    ).toBe(true);
  });

  it("keeps institutional examination participation idempotent and revocable", async () => {
    const store = institutionParticipationStore(getDatabase());
    const input = {
      learner: "learner-1",
      organizationId,
      assignmentId: "assignment-1",
      examId: "exam-1",
      version: "version-1",
      startsAt: at,
      issuedBy: "owner-1",
      at,
    };
    expect(await store.ensure(input)).toBe("created");
    expect(await store.ensure(input)).toBe("existing");
    expect(
      await store.listLearners({
        organizationId,
        assignmentId: "assignment-1",
      }),
    ).toEqual(["learner-1"]);
    expect(
      await store.revoke({
        learner: "learner-1",
        organizationId,
        assignmentId: "assignment-1",
        examId: "exam-1",
        version: "version-1",
        at: new Date(at.getTime() + 1000),
        actor: "owner-1",
        reason: "Assignment cancelled",
      }),
    ).toBe(true);
    expect(
      await store.listLearners({
        organizationId,
        assignmentId: "assignment-1",
      }),
    ).toEqual([]);
    // Re-targeting reactivates the same record instead of creating a duplicate.
    expect(await store.ensure(input)).toBe("created");
    expect(
      await store.listLearners({
        organizationId,
        assignmentId: "assignment-1",
      }),
    ).toEqual(["learner-1"]);
  });
});

describe("Phase 13 member role concurrency", () => {
  it("protects the last active owner when concurrent demotions race", async () => {
    const { memberships } = await seedOrganization();
    const results = await Promise.allSettled([
      memberships.changeRoles({
        organizationId,
        userId: "owner-1",
        nextRoles: ["admin"],
        at,
      }),
      memberships.changeRoles({
        organizationId,
        userId: "owner-2",
        nextRoles: ["admin"],
        at,
      }),
    ]);
    const rejected = results.filter((result) => result.status === "rejected");
    expect(rejected.length).toBeGreaterThanOrEqual(1);
    for (const result of rejected) {
      if (result.status === "rejected") {
        expect(result.reason).toBeInstanceOf(LastOrganizationOwnerError);
      }
    }
    const remaining = (
      await memberships.listForOrganization({ organizationId })
    ).filter((member) => member.roles.includes("owner"));
    expect(remaining.length).toBeGreaterThanOrEqual(1);
  });

  it("protects the last owner from removal and removes cohort memberships", async () => {
    const { memberships } = await seedOrganization();
    await expect(
      memberships.removeFromOrganization({
        organizationId,
        userId: "owner-1",
        at,
      }),
    ).resolves.toBe(true);
    await expect(
      memberships.removeFromOrganization({
        organizationId,
        userId: "owner-2",
        at,
      }),
    ).rejects.toBeInstanceOf(LastOrganizationOwnerError);
    await expect(
      memberships.removeFromOrganization({
        organizationId,
        userId: "learner-1",
        at,
      }),
    ).resolves.toBe(true);
    expect(
      await memberships.countAcceptedInOrganization({ organizationId }),
    ).toBe(1);
  });
});
