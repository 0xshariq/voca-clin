import { describe, expect, it, vi } from "vitest";
import { publishCurriculum } from "@/server/modules/curriculum/application/curriculum/publish-curriculum";
import { createCurriculum } from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { CurriculumPublicationGate } from "@/server/modules/curriculum/ports/curriculum-publication-gate";
import type { CurriculumRepositories } from "@/server/modules/curriculum/ports/curriculum-unit-of-work";

const at = new Date("2026-12-10T12:00:00.000Z");
const curriculum = createCurriculum({
  id: "507f1f77bcf86cd799439011",
  name: "Healthcare English",
  createdByUserId: "staff-1",
  createdAt: at,
  nodes: [
    {
      id: "unit-1",
      parentId: null,
      label: "Communication",
      sortOrder: 0,
      content: [
        {
          module: "learning",
          contentId: "lesson-1",
          versionId: "v1",
        },
      ],
    },
  ],
});

function createRepositories() {
  const updated: unknown[] = [];
  const audited: unknown[] = [];
  const repositories: CurriculumRepositories = {
    curricula: {
      createVersion: vi.fn(),
      findById: vi.fn().mockResolvedValue(curriculum),
      listPublished: vi.fn().mockResolvedValue([]),
      updateStatus: vi.fn(async (input) => {
        updated.push(input);
        return true;
      }),
    },
    auditRecords: {
      append: vi.fn(async (draft) => {
        audited.push(draft);
        return {
          ...draft,
          sequence: audited.length,
          previousHash: "0".repeat(64),
          hash: "1".repeat(64),
        };
      }),
      listFrom: vi.fn().mockResolvedValue([]),
    },
  };
  return { repositories, updated, audited };
}

describe("curriculum publication", () => {
  it("publishes only after the rights, review, and content gates pass", async () => {
    const state = createRepositories();
    const publicationGate: CurriculumPublicationGate = {
      check: vi.fn().mockResolvedValue({
        rightsEvidenceRecorded: true,
        reviewApproved: true,
        referencedContentPublished: true,
      }),
    };

    const published = await publishCurriculum(
      {
        id: curriculum.id,
        version: curriculum.version,
        reason: "Approved curriculum release",
      },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
        },
        publicationGate,
        unitOfWork: {
          transact: async <T>(
            work: (repos: CurriculumRepositories) => Promise<T>,
          ) => work(state.repositories),
        },
        now: () => at,
      },
    );

    expect(published.status).toBe("published");
    expect(state.updated).toHaveLength(1);
    expect(state.audited).toHaveLength(1);
  });

  it("fails closed and makes no curriculum update when any gate is missing", async () => {
    const state = createRepositories();
    await expect(
      publishCurriculum(
        {
          id: curriculum.id,
          version: curriculum.version,
          reason: "Attempted publish",
        },
        {
          accessPolicy: {
            authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
          },
          publicationGate: {
            check: vi.fn().mockResolvedValue({
              rightsEvidenceRecorded: false,
              reviewApproved: true,
              referencedContentPublished: true,
            }),
          },
          unitOfWork: {
            transact: async <T>(
              work: (repos: CurriculumRepositories) => Promise<T>,
            ) => work(state.repositories),
          },
          now: () => at,
        },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(state.updated).toHaveLength(0);
    expect(state.audited).toHaveLength(0);
  });
});
