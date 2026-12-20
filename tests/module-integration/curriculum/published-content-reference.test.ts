import { describe, expect, it, vi } from "vitest";
import { createCurriculum as createCurriculumUseCase } from "@/server/modules/curriculum/application/curriculum/create-curriculum";
import { publishCurriculum } from "@/server/modules/curriculum/application/curriculum/publish-curriculum";
import { updateCurriculumStructure } from "@/server/modules/curriculum/application/curriculum/update-curriculum-structure";
import {
  createCurriculum,
  reviseCurriculumStructure,
} from "@/server/modules/curriculum/domain/curriculum/curriculum";
import type { CurriculumPublicationGate } from "@/server/modules/curriculum/ports/curriculum-publication-gate";
import type { CurriculumRepositories } from "@/server/modules/curriculum/ports/curriculum-unit-of-work";
import {
  createContentRecord,
  reviseContentVersion,
  submitContentForReview,
} from "@/server/modules/governance/domain/content-record/content-record";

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
      prerequisiteNodeIds: [],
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
  let currentCurriculum = curriculum;
  let governanceRecord = submitContentForReview(
    createContentRecord({
      id: curriculum.id,
      contentType: "curriculum",
      owner: { type: "platform", id: "voca-clin" },
      currentVersion: {
        module: "curriculum",
        contentId: curriculum.id,
        versionId: String(curriculum.version),
      },
      createdByUserId: "staff-1",
      createdAt: at,
    }),
    "review-1",
    at,
  );
  const repositories: CurriculumRepositories = {
    curricula: {
      createVersion: vi.fn(async (version) => {
        currentCurriculum = version;
      }),
      findById: vi.fn(async () => currentCurriculum),
      listPublished: vi.fn().mockResolvedValue([]),
      updateStatus: vi.fn(async (input) => {
        updated.push(input);
        currentCurriculum = input.curriculum;
        return true;
      }),
      unpublishPublishedVersion: vi.fn().mockResolvedValue(true),
    },
    governanceContent: {
      create: vi.fn(),
      findById: vi.fn(async () => governanceRecord),
      updateCurrentVersion: vi.fn(),
      updateStatus: vi.fn(async (input) => {
        governanceRecord = input.record;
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
  return {
    repositories,
    updated,
    audited,
    getCurriculum: () => currentCurriculum,
    getGovernanceRecord: () => governanceRecord,
    setCurriculum: (value: typeof curriculum) => {
      currentCurriculum = value;
    },
    setGovernanceRecord: (value: typeof governanceRecord) => {
      governanceRecord = value;
    },
  };
}

describe("curriculum publication", () => {
  it("normalizes the curriculum ID consistently before persistence and audit", async () => {
    const state = createRepositories();
    const uppercaseId = curriculum.id.toUpperCase();
    const created = await createCurriculumUseCase(
      {
        id: uppercaseId,
        name: "Healthcare English",
        reason: "Create curriculum",
      },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
        },
        unitOfWork: {
          transact: async <T>(
            work: (repos: CurriculumRepositories) => Promise<T>,
          ) => work(state.repositories),
        },
        referenceData: {
          findActiveById: vi.fn(),
          listActiveByCategory: vi.fn(),
        },
        publishedContent: { isPublished: vi.fn() },
        now: () => at,
      },
    );

    expect(created.id).toBe(curriculum.id);
    expect(state.repositories.curricula.createVersion).toHaveBeenCalledWith(
      expect.objectContaining({ id: curriculum.id }),
    );
    expect(state.audited).toMatchObject([
      { resourceId: curriculum.id, action: "curriculum.create" },
    ]);
  });

  it("rejects a stale curriculum edit without creating a replacement version", async () => {
    const state = createRepositories();
    state.setCurriculum(
      reviseCurriculumStructure(curriculum, { nodes: [], at }),
    );

    await expect(
      updateCurriculumStructure(
        {
          id: curriculum.id,
          expectedVersion: curriculum.version,
          nodes: [],
          reason: "Stale editor save",
        },
        {
          accessPolicy: {
            authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
          },
          unitOfWork: {
            transact: async <T>(
              work: (repos: CurriculumRepositories) => Promise<T>,
            ) => work(state.repositories),
          },
          referenceData: {
            findActiveById: vi.fn(),
            listActiveByCategory: vi.fn(),
          },
          publishedContent: { isPublished: vi.fn() },
          now: () => at,
        },
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(state.repositories.curricula.createVersion).not.toHaveBeenCalled();
    expect(state.audited).toHaveLength(0);
  });

  it("saves a current curriculum edit as the next draft version", async () => {
    const state = createRepositories();
    const revised = await updateCurriculumStructure(
      {
        id: curriculum.id,
        expectedVersion: curriculum.version,
        nodes: [],
        reason: "Current editor save",
      },
      {
        accessPolicy: {
          authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
        },
        unitOfWork: {
          transact: async <T>(
            work: (repos: CurriculumRepositories) => Promise<T>,
          ) => work(state.repositories),
        },
        referenceData: {
          findActiveById: vi.fn(),
          listActiveByCategory: vi.fn(),
        },
        publishedContent: { isPublished: vi.fn() },
        now: () => at,
      },
    );

    expect(revised).toMatchObject({ version: 2, status: "draft" });
    expect(state.repositories.curricula.createVersion).toHaveBeenCalledWith(
      revised,
    );
  });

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

  it.each([
    ["rights evidence", "rightsEvidenceRecorded"],
    ["an approved review", "reviewApproved"],
    ["published referenced content", "referencedContentPublished"],
  ] as const)("fails closed and makes no curriculum update when %s is missing", async (_label, missingGate) => {
    const state = createRepositories();
    const eligibility = {
      rightsEvidenceRecorded: true,
      reviewApproved: true,
      referencedContentPublished: true,
    };
    eligibility[missingGate] = false;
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
            check: vi.fn().mockResolvedValue(eligibility),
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

  it("publishes a revised curriculum after its governance version is registered", async () => {
    const state = createRepositories();
    const dependencies = {
      accessPolicy: {
        authorize: vi.fn().mockResolvedValue({ userId: "staff-2" }),
      },
      publicationGate: {
        check: vi.fn().mockResolvedValue({
          rightsEvidenceRecorded: true,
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
    };
    const first = await publishCurriculum(
      { id: curriculum.id, version: 1, reason: "Publish v1" },
      dependencies,
    );
    const secondDraft = reviseCurriculumStructure(first, {
      nodes: [],
      at: new Date(at.getTime() + 1),
    });
    state.setCurriculum(secondDraft);
    state.setGovernanceRecord(
      submitContentForReview(
        reviseContentVersion(
          state.getGovernanceRecord(),
          {
            module: "curriculum",
            contentId: curriculum.id,
            versionId: "2",
          },
          new Date(at.getTime() + 1),
        ),
        "review-2",
        new Date(at.getTime() + 1),
      ),
    );

    const second = await publishCurriculum(
      { id: curriculum.id, version: 2, reason: "Publish v2" },
      dependencies,
    );

    expect(second.status).toBe("published");
    expect(state.getCurriculum()).toMatchObject({
      version: 2,
      status: "published",
    });
    expect(state.getGovernanceRecord()).toMatchObject({
      status: "published",
      currentVersion: { versionId: "2" },
    });
    expect(state.updated).toHaveLength(2);
    expect(state.audited).toHaveLength(2);
  });
});
