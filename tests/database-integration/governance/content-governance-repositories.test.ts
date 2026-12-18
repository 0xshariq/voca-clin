import { ObjectId } from "mongodb";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { phase7Migrations } from "@/server/application/composition/phase-7-migrations";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb/migration-runner";
import {
  AuditRecordMongoRepository,
  appendAuditRecord,
  Sha256AuditIntegrityVerifier,
} from "@/server/modules/audit-oversight";
import {
  createCurriculum as makeCurriculum,
  transitionCurriculum,
} from "@/server/modules/curriculum/domain/curriculum/curriculum";
import { CurriculumMongoRepository } from "@/server/modules/curriculum/infrastructure/persistence/mongodb/curriculum-mongo-repository";
import { isContentVersionPublished } from "@/server/modules/governance/application/publication/is-content-version-published";
import { revokeContentPermission } from "@/server/modules/governance/application/rights/revoke-content-permission";
import {
  createContentRecord,
  transitionContentRecord,
} from "@/server/modules/governance/domain/content-record/content-record";
import { createContentRights } from "@/server/modules/governance/domain/ownership-rights/content-rights";
import { createPublicationDecision } from "@/server/modules/governance/domain/publication/publication-decision";
import {
  decideContentReview,
  startContentReview,
} from "@/server/modules/governance/domain/review/content-review";
import { ContentPermissionMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/content-permission-mongo-repository";
import { ContentRegistryMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/content-registry-mongo-repository";
import { ContentReviewMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/content-review-mongo-repository";
import { GovernanceMongoUnitOfWork } from "@/server/modules/governance/infrastructure/persistence/mongodb/governance-mongo-unit-of-work";
import { PublicationDecisionMongoRepository } from "@/server/modules/governance/infrastructure/persistence/mongodb/publication-decision-mongo-repository";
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
  await runMigrations(testDatabase.database, phase7Migrations);
});

afterEach(async () => {
  await testDatabase?.close();
  testDatabase = undefined;
});

describe("Phase 7 governance repositories", () => {
  it("keeps rights, reviews, and publication decisions tied to exact versions", async () => {
    const database = getDatabase();
    const contentId = new ObjectId().toHexString();
    const version1 = {
      module: "curriculum",
      contentId: new ObjectId().toHexString(),
      versionId: "1",
    };
    const version2 = { ...version1, versionId: "2" };
    const content = createContentRecord({
      id: contentId,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: version1,
      createdByUserId: "staff-1",
      createdAt: new Date("2026-12-08T12:00:00.000Z"),
    });
    const contentRepository = new ContentRegistryMongoRepository(database);
    await contentRepository.create(content);

    const rightsRepository = new ContentPermissionMongoRepository(database);
    for (const [index, version] of [version1, version2].entries()) {
      await rightsRepository.create(
        createContentRights({
          id: new ObjectId().toHexString(),
          contentId,
          version,
          permittedUse: `Approved use ${index}`,
          permissionEvidenceReference: `evidence-${index}`,
          recordedByUserId: "staff-1",
          recordedAt: new Date(`2026-12-0${index + 8}T12:00:00.000Z`),
        }),
      );
    }

    const reviewRepository = new ContentReviewMongoRepository(database);
    const review = startContentReview({
      id: new ObjectId().toHexString(),
      contentId,
      version: version1,
      startedByUserId: "staff-1",
      startedAt: new Date("2026-12-08T12:00:00.000Z"),
    });
    await reviewRepository.create(review);
    const approved = decideContentReview(review, {
      decision: "approved",
      reviewerUserId: "staff-2",
      reason: "Approved for publication",
      decidedAt: new Date("2026-12-08T13:00:00.000Z"),
    });
    expect(await reviewRepository.update(approved, "pending")).toBe(true);

    expect(
      await rightsRepository.listForContentVersion(contentId, version1),
    ).toHaveLength(1);
    expect(
      await reviewRepository.findLatestForVersion({
        contentId,
        version: version1,
      }),
    ).toMatchObject({ decision: "approved" });
    expect(
      await reviewRepository.findLatestForVersion({
        contentId,
        version: version2,
      }),
    ).toBeNull();

    const publications = new PublicationDecisionMongoRepository(database);
    await publications.append(
      createPublicationDecision({
        id: new ObjectId().toHexString(),
        contentId,
        version: version1,
        action: "publish",
        actorUserId: "staff-2",
        reason: "Approved for publication",
        decidedAt: new Date("2026-12-08T14:00:00.000Z"),
      }),
    );
    expect(await publications.listForContent(contentId)).toHaveLength(1);
  });

  it("appends required audit events in the same transaction", async () => {
    const unitOfWork = new GovernanceMongoUnitOfWork(getDatabase());
    const contentId = new ObjectId().toHexString();
    const at = new Date("2026-12-08T12:00:00.000Z");
    const content = createContentRecord({
      id: contentId,
      contentType: "lesson",
      owner: { type: "platform", id: "voca-clin" },
      createdByUserId: "staff-1",
      createdAt: at,
    });

    await unitOfWork.transact(async (repositories) => {
      await repositories.content.create(content);
      await appendAuditRecord(
        {
          actorId: "staff-1",
          actorKind: "user",
          action: "governance.content.register",
          resourceType: "content",
          resourceId: contentId,
          outcome: "success",
          reason: "Initial content registration",
        },
        { repository: repositories.auditRecords, now: () => at },
      );
    });

    expect(
      await new ContentRegistryMongoRepository(getDatabase()).findById(
        contentId,
      ),
    ).toMatchObject({ id: contentId, status: "draft" });
    await expect(
      new AuditRecordMongoRepository(
        getDatabase(),
        new Sha256AuditIntegrityVerifier(),
      ).listFrom(1),
    ).resolves.toMatchObject([
      {
        action: "governance.content.register",
        resourceId: contentId,
        reason: "Initial content registration",
      },
    ]);
  });

  it("rolls back a governance mutation when its required audit record fails", async () => {
    const unitOfWork = new GovernanceMongoUnitOfWork(getDatabase());
    const contentId = new ObjectId().toHexString();
    const content = createContentRecord({
      id: contentId,
      contentType: "lesson",
      owner: { type: "platform", id: "voca-clin" },
      createdByUserId: "staff-1",
      createdAt: new Date("2026-12-08T12:00:00.000Z"),
    });

    await expect(
      unitOfWork.transact(async (repositories) => {
        await repositories.content.create(content);
        await appendAuditRecord(
          {
            actorId: "staff-1",
            actorKind: "user",
            action: "governance.content.register",
            resourceType: "content",
            resourceId: contentId,
            outcome: "success",
            reason: "Valid audit record before transaction failure",
          },
          {
            repository: repositories.auditRecords,
            now: () => new Date("2026-12-08T12:00:00.000Z"),
          },
        );
        throw new Error("Trigger transaction rollback.");
      }),
    ).rejects.toThrow("Trigger transaction rollback.");

    await expect(
      new ContentRegistryMongoRepository(getDatabase()).findById(contentId),
    ).resolves.toBeNull();
    await expect(
      new AuditRecordMongoRepository(
        getDatabase(),
        new Sha256AuditIntegrityVerifier(),
      ).listFrom(1),
    ).resolves.toEqual([]);
  });

  it("atomically withdraws a curriculum version when its final rights record is revoked", async () => {
    const database = getDatabase();
    const contentId = new ObjectId().toHexString();
    const rightsId = new ObjectId().toHexString();
    const at = new Date("2026-12-09T12:00:00.000Z");
    const version = {
      module: "curriculum",
      contentId,
      versionId: "1",
    };

    const curriculumRepository = new CurriculumMongoRepository(database);
    const draftCurriculum = makeCurriculum({
      id: contentId,
      name: "Healthcare English",
      createdByUserId: "staff-1",
      createdAt: at,
    });
    await curriculumRepository.createVersion(draftCurriculum);
    const publishedCurriculum = transitionCurriculum(
      draftCurriculum,
      "published",
      at,
    );
    await curriculumRepository.updateStatus({
      id: contentId,
      version: 1,
      expectedStatus: "draft",
      curriculum: publishedCurriculum,
    });

    const contentRepository = new ContentRegistryMongoRepository(database);
    const content = createContentRecord({
      id: contentId,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: version,
      createdByUserId: "staff-1",
      createdAt: at,
    });
    await contentRepository.create(content);
    const inReview = transitionContentRecord(content, "in-review", at);
    await contentRepository.updateStatus({
      id: contentId,
      expectedStatus: "draft",
      expectedVersion: version,
      record: inReview,
    });
    const publishedContent = transitionContentRecord(inReview, "published", at);
    await contentRepository.updateStatus({
      id: contentId,
      expectedStatus: "in-review",
      expectedVersion: version,
      record: publishedContent,
    });
    await new ContentPermissionMongoRepository(database).create(
      createContentRights({
        id: rightsId,
        contentId,
        version,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence",
        recordedByUserId: "staff-1",
        recordedAt: at,
      }),
    );

    await revokeContentPermission(
      { id: rightsId, reason: "Permission withdrawn" },
      {
        accessPolicy: {
          authorize: async () => ({ userId: "staff-2" }),
        },
        unitOfWork: new GovernanceMongoUnitOfWork(database),
        now: () => at,
      },
    );

    await expect(contentRepository.findById(contentId)).resolves.toMatchObject({
      status: "unpublished",
    });
    await expect(
      curriculumRepository.findById({ id: contentId, version: 1 }),
    ).resolves.toMatchObject({ status: "unpublished" });
    await expect(
      new ContentPermissionMongoRepository(database).findById(rightsId),
    ).resolves.toMatchObject({ status: "revoked" });
  });

  it("records an exact-version unpublish when revoking rights for historical content", async () => {
    const database = getDatabase();
    const contentId = new ObjectId().toHexString();
    const rightsId = new ObjectId().toHexString();
    const publishedAt = new Date("2026-12-09T12:00:00.000Z");
    const revokedAt = new Date("2026-12-10T12:00:00.000Z");
    const version1 = {
      module: "curriculum",
      contentId,
      versionId: "1",
    };
    const version2 = { ...version1, versionId: "2" };
    const curriculumRepository = new CurriculumMongoRepository(database);
    const firstCurriculum = makeCurriculum({
      id: contentId,
      name: "Healthcare English",
      createdByUserId: "staff-1",
      createdAt: publishedAt,
    });
    await curriculumRepository.createVersion({
      ...firstCurriculum,
      status: "published",
    });
    await curriculumRepository.createVersion({
      ...firstCurriculum,
      version: 2,
      status: "published",
      updatedAt: publishedAt,
    });

    const contentRepository = new ContentRegistryMongoRepository(database);
    const draft = createContentRecord({
      id: contentId,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: version2,
      createdByUserId: "staff-1",
      createdAt: publishedAt,
    });
    const inReview = transitionContentRecord(draft, "in-review", publishedAt);
    const published = transitionContentRecord(
      inReview,
      "published",
      publishedAt,
    );
    await contentRepository.create(draft);
    await contentRepository.updateStatus({
      id: contentId,
      expectedStatus: "draft",
      expectedVersion: version2,
      record: inReview,
    });
    await contentRepository.updateStatus({
      id: contentId,
      expectedStatus: "in-review",
      expectedVersion: version2,
      record: published,
    });

    const rightsRepository = new ContentPermissionMongoRepository(database);
    await rightsRepository.create(
      createContentRights({
        id: rightsId,
        contentId,
        version: version1,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence",
        recordedByUserId: "staff-1",
        recordedAt: publishedAt,
      }),
    );
    const publications = new PublicationDecisionMongoRepository(database);
    for (const [index, version] of [version1, version2].entries()) {
      await publications.append(
        createPublicationDecision({
          id: new ObjectId().toHexString(),
          contentId,
          version,
          action: "publish",
          actorUserId: "staff-1",
          reason: "Approved for publication",
          decidedAt: new Date(publishedAt.getTime() + index),
        }),
      );
    }

    await revokeContentPermission(
      { id: rightsId, reason: "Historical permission withdrawn" },
      {
        accessPolicy: {
          authorize: async () => ({ userId: "staff-2" }),
        },
        unitOfWork: new GovernanceMongoUnitOfWork(database),
        now: () => revokedAt,
      },
    );

    await expect(contentRepository.findById(contentId)).resolves.toMatchObject({
      status: "published",
      currentVersion: version2,
    });
    await expect(
      curriculumRepository.findById({ id: contentId, version: 1 }),
    ).resolves.toMatchObject({ status: "unpublished" });
    const dependencies = {
      content: contentRepository,
      publications,
    };
    await expect(
      isContentVersionPublished(version1, dependencies),
    ).resolves.toBe(false);
    await expect(
      isContentVersionPublished(version2, dependencies),
    ).resolves.toBe(true);
  });
});
