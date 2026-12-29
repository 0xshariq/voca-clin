import { describe, expect, it, vi } from "vitest";
import { createCurriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import { registerContentVersion } from "@/server/modules/governance/application/content/register-content-version";
import { publishContentVersion } from "@/server/modules/governance/application/publication/publish-content-version";
import { recordReviewDecision } from "@/server/modules/governance/application/review/record-review-decision";
import { startContentReview } from "@/server/modules/governance/application/review/start-content-review";
import { recordContentPermission } from "@/server/modules/governance/application/rights/record-content-permission";
import { revokeContentPermission } from "@/server/modules/governance/application/rights/revoke-content-permission";
import {
  createContentRecord,
  transitionContentRecord,
} from "@/server/modules/governance/domain/content-record/content-record";
import {
  type ContentRights,
  createContentRights,
} from "@/server/modules/governance/domain/ownership-rights/content-rights";
import type { PublicationDecision } from "@/server/modules/governance/domain/publication/publication-decision";
import type { ContentReview } from "@/server/modules/governance/domain/review/content-review";
import type { GovernanceRepositories } from "@/server/modules/governance/ports/governance-unit-of-work";

const contentId = "507f1f77bcf86cd799439011";
const rightsId = "507f1f77bcf86cd799439012";
const reviewId = "507f1f77bcf86cd799439013";
const publicationId = "507f1f77bcf86cd799439014";
const at = new Date("2026-12-09T12:00:00.000Z");
const version = {
  module: "curriculum",
  contentId: "507f1f77bcf86cd799439015",
  versionId: "1",
};

function createRepositories() {
  let content = createContentRecord({
    id: contentId,
    contentType: "curriculum",
    reviewDomain: "general-english",
    owner: { type: "platform", id: "voca-clin" },
    currentVersion: version,
    createdByUserId: "author-1",
    createdAt: at,
  });
  let review: ContentReview | null = null;
  const rights: ContentRights[] = [];
  const publications: PublicationDecision[] = [];
  const audits: unknown[] = [];
  const reviews: ContentReview[] = [];
  const queryOrder: string[] = [];
  const listRightsForVersion = vi.fn(async () => {
    queryOrder.push("rights");
    return rights;
  });
  const findReviewById = vi.fn(async (id: string) => {
    queryOrder.push("review");
    return reviews.find((item) => item.id === id) ?? null;
  });

  const repositories: GovernanceRepositories = {
    reviewerAuthority: {
      verify: async (userId, domain) => ({
        qualificationId: "test-qualification",
        staffId: userId,
        category: domain === "content-rights" ? "content-rights" : "academic",
        domains: [domain],
        verifiedAt: at,
        verifiedBy: "manager",
        approvedBy: "approver",
        expiresAt: null,
        revision: 2,
      }),
    },
    content: {
      create: vi.fn(async (record) => {
        content = record;
      }),
      findById: vi.fn(async () => content),
      updateStatus: vi.fn(async ({ record }) => {
        content = record;
        return true;
      }),
      updateCurrentVersion: vi.fn(async ({ version, updatedAt }) => {
        content = {
          ...content,
          currentVersion: version,
          activeReviewId: null,
          status: "draft",
          updatedAt,
        };
        return true;
      }),
    },
    reviews: {
      create: vi.fn(async (created) => {
        reviews.push(created);
        review = created;
      }),
      findById: findReviewById,
      findLatestForVersion: vi.fn(async () => reviews.at(-1) ?? null),
      update: vi.fn(async (updated) => {
        const index = reviews.findIndex((item) => item.id === updated.id);
        if (index >= 0) reviews[index] = updated;
        review = updated;
        return true;
      }),
    },
    rights: {
      create: vi.fn(async (record) => {
        rights.push(record);
      }),
      findById: vi.fn(
        async (id) => rights.find((record) => record.id === id) ?? null,
      ),
      listForContentVersion: listRightsForVersion,
      revoke: vi.fn(async (updated) => {
        const index = rights.findIndex((record) => record.id === updated.id);
        if (index < 0) return false;
        rights[index] = updated;
        return true;
      }),
    },
    publications: {
      append: vi.fn(async (decision) => {
        publications.push(decision);
      }),
      listForContent: vi.fn(async () => publications),
    },
    curricula: {
      findById: vi.fn(async () => ({
        ...createCurriculum({
          id: version.contentId,
          name: "Published curriculum",
          createdByUserId: "author-1",
          createdAt: at,
        }),
        status: "published" as const,
      })),
      unpublishPublishedVersion: vi.fn(async () => true),
    },
    auditRecords: {
      append: vi.fn(async (draft) => {
        audits.push(draft);
        return {
          ...draft,
          sequence: audits.length,
          previousHash: "0".repeat(64),
          hash: "1".repeat(64),
        };
      }),
      listFrom: vi.fn(async () => []),
    },
  };
  return {
    repositories,
    rights,
    publications,
    audits,
    getContent: () => content,
    getReview: () => review,
    reviews: () => reviews,
    findReviewById,
    listRightsForVersion,
    queryOrder,
    setContent: (updated: typeof content) => {
      content = updated;
    },
  };
}

describe("governance publication workflow", () => {
  it("records permission, reviews the exact version, and publishes with audit history", async () => {
    const state = createRepositories();
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };
    const accessPolicy = {
      authorize: vi
        .fn()
        .mockResolvedValueOnce({ userId: "rights-reviewer" })
        .mockResolvedValueOnce({ userId: "author-1" })
        .mockResolvedValueOnce({ userId: "reviewer-1" })
        .mockResolvedValueOnce({ userId: "publisher-1" }),
    };

    await recordContentPermission(
      {
        id: rightsId,
        contentId: contentId.toUpperCase(),
        version,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence-1",
        reason: "Permission evidence received",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );
    await startContentReview(
      {
        id: reviewId,
        contentId,
        reason: "Content ready for review",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );
    await recordReviewDecision(
      {
        reviewId,
        decision: "approved",
        reason: "Review criteria met",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );
    state.queryOrder.length = 0;
    await publishContentVersion(
      {
        decisionId: publicationId,
        contentId,
        reason: "Approved for release",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );

    expect(state.getContent()).toMatchObject({ status: "published" });
    expect(state.rights[0]?.contentId).toBe(contentId);
    expect(state.getReview()).toMatchObject({
      decision: "approved",
      version,
    });
    expect(state.rights).toHaveLength(1);
    expect(state.publications).toHaveLength(1);
    expect(state.audits).toHaveLength(4);
    expect(state.queryOrder).toEqual(["rights", "review"]);
  });

  it("uses the current review ID rather than timestamp ordering", async () => {
    const state = createRepositories();
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };
    const accessPolicy = {
      authorize: vi.fn().mockResolvedValue({ userId: "reviewer-1" }),
    };
    const older = await startContentReview(
      { id: reviewId, contentId, reason: "First submission" },
      { accessPolicy, unitOfWork, now: () => at },
    );
    state.setContent(transitionContentRecord(state.getContent(), "draft", at));
    const current = await startContentReview(
      {
        id: "507f1f77bcf86cd799439017",
        contentId,
        reason: "Resubmitted content",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );

    expect(older.startedAt).toEqual(current.startedAt);
    await expect(
      recordReviewDecision(
        {
          reviewId: older.id,
          decision: "approved",
          reason: "Old review",
        },
        { accessPolicy, unitOfWork, now: () => at },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(state.repositories.reviews.update).not.toHaveBeenCalled();
    expect(state.getContent().activeReviewId).toBe(current.id);
  });

  it("normalizes a version reference once before checking and registering it", async () => {
    const state = createRepositories();
    const contentVersionReader = { exists: vi.fn().mockResolvedValue(true) };
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };
    const version = {
      module: "curriculum",
      contentId: "507f1f77bcf86cd799439018",
      versionId: "2",
    };

    await registerContentVersion(
      {
        contentId,
        version: {
          module: ` ${version.module} `,
          contentId: ` ${version.contentId} `,
          versionId: ` ${version.versionId} `,
        },
        reason: "Register revised version",
      },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-1" }),
        },
        unitOfWork,
        contentVersionReader,
        now: () => at,
      },
    );

    expect(contentVersionReader.exists).toHaveBeenCalledWith(version);
    expect(state.getContent().currentVersion).toEqual(version);

    contentVersionReader.exists.mockResolvedValue(false);
    await expect(
      registerContentVersion(
        { contentId, version, reason: "Missing version" },
        {
          accessPolicy: {
            authorize: vi.fn().mockResolvedValue({ userId: "staff-1" }),
          },
          unitOfWork,
          contentVersionReader,
          now: () => at,
        },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("does not allow the review submitter to approve their content", async () => {
    const state = createRepositories();
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };
    const accessPolicy = {
      authorize: vi.fn().mockResolvedValue({ userId: "author-1" }),
    };

    await startContentReview(
      {
        id: reviewId,
        contentId,
        reason: "Content ready for review",
      },
      { accessPolicy, unitOfWork, now: () => at },
    );

    await expect(
      recordReviewDecision(
        {
          reviewId,
          decision: "approved",
          reason: "Self-approval",
        },
        { accessPolicy, unitOfWork, now: () => at },
      ),
    ).rejects.toThrow("cannot decide that review");

    expect(state.getReview()).toMatchObject({
      decision: "pending",
      reviewerUserId: null,
    });
    expect(state.audits).toHaveLength(1);
  });

  it("atomically unpublishes content when revoking its last active rights record", async () => {
    const state = createRepositories();
    const published = transitionContentRecord(
      transitionContentRecord(state.getContent(), "in-review", at),
      "published",
      at,
    );
    state.setContent(published);
    state.rights.push(
      createContentRights({
        id: rightsId,
        contentId,
        version,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence-1",
        recordedByUserId: "staff-1",
        recordedAt: at,
      }),
    );
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };

    await revokeContentPermission(
      { id: rightsId, reason: "Permission withdrawn" },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-1" }),
        },
        unitOfWork,
        now: () => at,
      },
    );

    expect(state.getContent().status).toBe("unpublished");
    expect(
      state.repositories.curricula.unpublishPublishedVersion,
    ).toHaveBeenCalledWith({
      id: version.contentId,
      version: 1,
      updatedAt: at,
    });
    expect(state.publications).toMatchObject([
      { action: "unpublish", contentId, version },
    ]);
    expect(state.audits).toHaveLength(2);
  });

  it("keeps content published if another active rights record still covers that version", async () => {
    const state = createRepositories();
    state.setContent(
      transitionContentRecord(
        transitionContentRecord(state.getContent(), "in-review", at),
        "published",
        at,
      ),
    );
    state.rights.push(
      createContentRights({
        id: rightsId,
        contentId,
        version,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence-1",
        recordedByUserId: "staff-1",
        recordedAt: at,
      }),
      createContentRights({
        id: "507f1f77bcf86cd799439016",
        contentId,
        version,
        permittedUse: "Platform learning",
        permissionEvidenceReference: "rights-evidence-2",
        recordedByUserId: "staff-2",
        recordedAt: at,
      }),
    );
    const unitOfWork = {
      transact: async <T>(
        work: (repositories: GovernanceRepositories) => Promise<T>,
      ) => work(state.repositories),
    };

    await revokeContentPermission(
      { id: rightsId, reason: "One permission withdrawn" },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-1" }),
        },
        unitOfWork,
        now: () => at,
      },
    );

    expect(state.getContent().status).toBe("published");
    expect(
      state.repositories.curricula.unpublishPublishedVersion,
    ).not.toHaveBeenCalled();
    expect(state.publications).toHaveLength(0);
    expect(state.audits).toHaveLength(1);
  });
});
