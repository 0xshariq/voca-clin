import { describe, expect, it, vi } from "vitest";
import { GovernanceCurriculumPublicationGate } from "@/server/application/workflows/governance-curriculum-publication-gate";
import { createCurriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import {
  createContentRecord,
  submitContentForReview,
} from "@/server/modules/governance/domain/content-record/content-record";
import { createContentRights } from "@/server/modules/governance/domain/ownership-rights/content-rights";
import {
  decideContentReview,
  startContentReview,
} from "@/server/modules/governance/domain/review/content-review";
import type { GovernanceRepositories } from "@/server/modules/governance/ports/governance-unit-of-work";

const at = new Date("2026-12-08T12:00:00.000Z");
const curriculumId = "507f1f77bcf86cd799439011";
const curriculumVersion = {
  module: "curriculum",
  contentId: curriculumId,
  versionId: "1",
};

function createGate(options: {
  rightsRecorded: boolean;
  reviewApproved: boolean;
  referencedContentPublished: boolean;
}) {
  const pendingReview = startContentReview({
    id: "507f1f77bcf86cd799439013",
    contentId: curriculumId,
    version: curriculumVersion,
    startedByUserId: "staff-1",
    startedAt: at,
  });
  const record = submitContentForReview(
    createContentRecord({
      id: curriculumId,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: curriculumVersion,
      createdByUserId: "staff-1",
      createdAt: at,
    }),
    pendingReview.id,
    at,
  );
  const rights = createContentRights({
    id: "507f1f77bcf86cd799439012",
    contentId: curriculumId,
    version: curriculumVersion,
    permittedUse: "Platform learning",
    permissionEvidenceReference: "evidence-1",
    recordedByUserId: "staff-1",
    recordedAt: at,
  });
  const review = options.reviewApproved
    ? decideContentReview(pendingReview, {
        decision: "approved",
        reviewerUserId: "staff-2",
        reason: "Approved",
        decidedAt: at,
      })
    : pendingReview;
  const repositories: Pick<
    GovernanceRepositories,
    "content" | "rights" | "reviews"
  > = {
    content: {
      findById: vi.fn().mockResolvedValue(record),
      create: vi.fn(),
      updateStatus: vi.fn(),
      updateCurrentVersion: vi.fn(),
    },
    rights: {
      create: vi.fn(),
      findById: vi.fn(),
      listForContentVersion: vi
        .fn()
        .mockResolvedValue(options.rightsRecorded ? [rights] : []),
      revoke: vi.fn(),
    },
    reviews: {
      create: vi.fn(),
      findById: vi.fn().mockResolvedValue(review),
      findLatestForVersion: vi.fn(),
      update: vi.fn(),
    },
  };
  const publishedContent = {
    isPublished: vi.fn().mockResolvedValue(options.referencedContentPublished),
  };
  return {
    gate: new GovernanceCurriculumPublicationGate(
      repositories,
      publishedContent,
    ),
    repositories,
    publishedContent,
  };
}

describe("governance curriculum publication gate", () => {
  it("requires exact-version rights, approved review, and all referenced content to be published", async () => {
    const state = createGate({
      rightsRecorded: true,
      reviewApproved: true,
      referencedContentPublished: true,
    });
    const curriculum = createCurriculum({
      id: curriculumId,
      name: "Healthcare English",
      createdByUserId: "staff-1",
      createdAt: at,
      nodes: [
        {
          id: "unit-1",
          parentId: null,
          label: "Communication",
          sortOrder: 0,
          prerequisiteNodeIds: [],
          content: [
            {
              module: "learning",
              contentId: "lesson-1",
              versionId: "v2",
            },
          ],
        },
      ],
    });

    await expect(state.gate.check(curriculum)).resolves.toEqual({
      rightsEvidenceRecorded: true,
      reviewApproved: true,
      referencedContentPublished: true,
    });
    expect(
      state.repositories.rights.listForContentVersion,
    ).toHaveBeenCalledWith(curriculumId, curriculumVersion);
    expect(state.publishedContent.isPublished).toHaveBeenCalledWith({
      module: "learning",
      contentId: "lesson-1",
      versionId: "v2",
    });
  });

  it("fails closed when any required publication condition is missing", async () => {
    const state = createGate({
      rightsRecorded: false,
      reviewApproved: false,
      referencedContentPublished: false,
    });
    const curriculum = createCurriculum({
      id: curriculumId,
      name: "Healthcare English",
      createdByUserId: "staff-1",
      createdAt: at,
      nodes: [
        {
          id: "unit-1",
          parentId: null,
          label: "Communication",
          sortOrder: 0,
          prerequisiteNodeIds: [],
          content: [
            {
              module: "learning",
              contentId: "lesson-1",
              versionId: "v2",
            },
          ],
        },
      ],
    });

    await expect(state.gate.check(curriculum)).resolves.toEqual({
      rightsEvidenceRecorded: false,
      reviewApproved: false,
      referencedContentPublished: false,
    });
  });
});
