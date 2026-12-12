import { describe, expect, it, vi } from "vitest";
import { publishContentVersion } from "@/server/modules/governance/application/publication/publish-content-version";
import {
  createContentRecord,
  transitionContentRecord,
} from "@/server/modules/governance/domain/content-record/content-record";
import { createContentRights } from "@/server/modules/governance/domain/ownership-rights/content-rights";
import {
  decideContentReview,
  startContentReview,
} from "@/server/modules/governance/domain/review/content-review";
import type { GovernanceRepositories } from "@/server/modules/governance/ports/governance-unit-of-work";

const now = new Date("2026-12-08T12:00:00.000Z");
const contentId = "507f1f77bcf86cd799439011";
const version = {
  module: "curriculum",
  contentId: "507f1f77bcf86cd799439012",
  versionId: "v1",
};

function createDependencies(rightsVersionId: string | null) {
  const content = transitionContentRecord(
    createContentRecord({
      id: contentId,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: version,
      createdByUserId: "staff-1",
      createdAt: now,
    }),
    "in-review",
    now,
  );
  const pendingReview = startContentReview({
    id: "507f1f77bcf86cd799439013",
    contentId,
    version,
    startedByUserId: "staff-1",
    startedAt: now,
  });
  const approvedReview = decideContentReview(pendingReview, {
    decision: "approved",
    reviewerUserId: "staff-2",
    reason: "Approved",
    decidedAt: now,
  });
  const rights = createContentRights({
    id: "507f1f77bcf86cd799439014",
    contentId,
    version: { ...version, versionId: rightsVersionId ?? version.versionId },
    permittedUse: "Platform learning",
    permissionEvidenceReference: "evidence-1",
    recordedByUserId: "staff-1",
    recordedAt: now,
  });
  const updateStatus = vi.fn().mockResolvedValue(true);
  const appendPublication = vi.fn().mockResolvedValue(undefined);
  const appendAudit = vi.fn().mockResolvedValue(undefined);
  const repositories: GovernanceRepositories = {
    content: {
      findById: vi.fn().mockResolvedValue(content),
      updateStatus,
      updateCurrentVersion: vi.fn(),
      create: vi.fn(),
    },
    reviews: {
      create: vi.fn(),
      findById: vi.fn(),
      findLatestForVersion: vi.fn().mockResolvedValue(approvedReview),
      update: vi.fn(),
    },
    rights: {
      create: vi.fn(),
      findById: vi.fn(),
      listForContentVersion: vi
        .fn()
        .mockResolvedValue(rightsVersionId ? [rights] : []),
      revoke: vi.fn(),
    },
    publications: {
      append: appendPublication,
      listForContent: vi.fn().mockResolvedValue([]),
    },
    auditRecords: {
      append: appendAudit,
      listFrom: vi.fn(),
    },
  };
  return {
    dependencies: {
      accessPolicy: {
        authorize: vi.fn().mockResolvedValue({ userId: "staff-3" }),
      },
      unitOfWork: {
        transact: async <T>(
          work: (repos: GovernanceRepositories) => Promise<T>,
        ) => work(repositories),
      },
      now: () => now,
    },
    repositories,
    updateStatus,
    appendPublication,
    appendAudit,
  };
}

describe("content publication", () => {
  it("requires rights evidence for the exact version and an approved review", async () => {
    const state = createDependencies(null);

    await expect(
      publishContentVersion(
        {
          decisionId: "507f1f77bcf86cd799439015",
          contentId,
          reason: "Ready to publish",
        },
        state.dependencies,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(
      state.repositories.rights.listForContentVersion,
    ).toHaveBeenCalledWith(contentId, version);
    expect(state.updateStatus).not.toHaveBeenCalled();
    expect(state.appendPublication).not.toHaveBeenCalled();
  });

  it("records publication and its audit event after the eligibility checks", async () => {
    const state = createDependencies("v1");

    await publishContentVersion(
      {
        decisionId: "507f1f77bcf86cd799439015",
        contentId,
        reason: "Ready to publish",
      },
      state.dependencies,
    );

    expect(state.updateStatus).toHaveBeenCalledOnce();
    expect(state.appendPublication).toHaveBeenCalledOnce();
    expect(state.appendAudit).toHaveBeenCalledOnce();
  });
});
