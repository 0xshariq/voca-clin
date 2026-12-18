import { describe, expect, it, vi } from "vitest";
import { isContentVersionPublished } from "@/server/modules/governance/application/publication/is-content-version-published";
import {
  createContentRecord,
  transitionContentRecord,
} from "@/server/modules/governance/domain/content-record/content-record";

const version = {
  module: "learning",
  contentId: "activity-1",
  versionId: "opaque:release-a",
};
const at = new Date("2026-12-17T10:00:00.000Z");

function publishedRecord() {
  const draft = createContentRecord({
    id: version.contentId,
    contentType: "learning-activity",
    owner: { type: "platform", id: "voca-clin" },
    currentVersion: version,
    createdByUserId: "staff-1",
    createdAt: at,
  });
  return transitionContentRecord(
    transitionContentRecord(draft, "in-review", at),
    "published",
    at,
  );
}

describe("published content version lookup", () => {
  it("allows only the record's exact currently published module and version", async () => {
    const record = publishedRecord();
    const dependencies = {
      content: { findById: vi.fn().mockResolvedValue(record) },
      publications: { listForContent: vi.fn().mockResolvedValue([]) },
    };

    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(true);
    await expect(
      isContentVersionPublished(
        { ...version, versionId: "opaque:other" },
        dependencies,
      ),
    ).resolves.toBe(false);
    await expect(
      isContentVersionPublished(
        { ...version, module: "curriculum" },
        dependencies,
      ),
    ).resolves.toBe(false);
    expect(dependencies.content.findById).toHaveBeenCalledWith(
      version.contentId,
    );
  });

  it("denies a version after that exact version is unpublished", async () => {
    const dependencies = {
      content: {
        findById: vi
          .fn()
          .mockResolvedValue(
            transitionContentRecord(publishedRecord(), "unpublished", at),
          ),
      },
      publications: {
        listForContent: vi.fn().mockResolvedValue([
          {
            id: "decision-1",
            contentId: version.contentId,
            version,
            action: "unpublish",
            actorUserId: "staff-1",
            reason: "Withdrawn",
            decidedAt: at,
          },
        ]),
      },
    };

    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(false);
  });

  it("preserves an older published version until it is explicitly unpublished", async () => {
    const record = {
      ...publishedRecord(),
      currentVersion: {
        module: "learning",
        contentId: version.contentId,
        versionId: "opaque:release-b",
      },
    };
    const historicalPublish = {
      id: "decision-old",
      contentId: version.contentId,
      version,
      action: "publish" as const,
      actorUserId: "staff-1",
      reason: "Approved historical version",
      decidedAt: at,
    };
    const publications = {
      listForContent: vi.fn().mockResolvedValue([
        historicalPublish,
        {
          ...historicalPublish,
          id: "decision-new",
          version: {
            module: "learning",
            contentId: version.contentId,
            versionId: "opaque:release-b",
          },
          decidedAt: new Date(at.getTime() + 1_000),
        },
      ]),
    };
    const dependencies = {
      content: { findById: vi.fn().mockResolvedValue(record) },
      publications,
    };

    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(true);

    publications.listForContent.mockResolvedValue([
      historicalPublish,
      {
        ...historicalPublish,
        id: "decision-old-unpublish",
        action: "unpublish",
        decidedAt: new Date(at.getTime() + 2_000),
      },
    ]);
    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(false);
  });

  it("denies an exact-version unpublish when decision timestamps tie", async () => {
    const record = {
      ...publishedRecord(),
      currentVersion: {
        module: "learning",
        contentId: version.contentId,
        versionId: "opaque:release-b",
      },
    };
    const decisions = [
      {
        id: "ffffffffffffffffffffffff",
        contentId: version.contentId,
        version,
        action: "publish" as const,
        actorUserId: "staff-1",
        reason: "Published",
        decidedAt: at,
      },
      {
        id: "000000000000000000000000",
        contentId: version.contentId,
        version,
        action: "unpublish" as const,
        actorUserId: "staff-1",
        reason: "Withdrawn",
        decidedAt: at,
      },
    ];
    const dependencies = {
      content: { findById: vi.fn().mockResolvedValue(record) },
      publications: {
        listForContent: vi.fn().mockResolvedValue(decisions),
      },
    };

    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(false);
    dependencies.publications.listForContent.mockResolvedValue(
      [...decisions].reverse(),
    );
    await expect(
      isContentVersionPublished(version, dependencies),
    ).resolves.toBe(false);
  });
});
