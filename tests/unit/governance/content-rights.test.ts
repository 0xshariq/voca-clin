import { describe, expect, it } from "vitest";
import {
  ContentRightsInvariantError,
  createContentRights,
  revokeContentRights,
} from "@/server/modules/governance/domain/ownership-rights/content-rights";

const recordedAt = new Date("2026-12-08T12:00:00.000Z");

describe("content rights", () => {
  it("records permitted use and evidence without supplying licence wording", () => {
    const rights = createContentRights({
      id: "rights-1",
      contentId: "content-1",
      version: {
        module: "curriculum",
        contentId: "lesson-1",
        versionId: "v1",
      },
      permittedUse: "Platform learning content",
      permissionEvidenceReference: "evidence-1",
      recordedByUserId: "staff-1",
      recordedAt,
    });

    expect(rights).toMatchObject({
      contentId: "content-1",
      permittedUse: "Platform learning content",
      permissionEvidenceReference: "evidence-1",
      status: "recorded",
      revokedAt: null,
    });
  });

  it("requires a permission evidence reference before rights can be recorded", () => {
    expect(() =>
      createContentRights({
        id: "rights-1",
        contentId: "content-1",
        version: {
          module: "curriculum",
          contentId: "lesson-1",
          versionId: "v1",
        },
        permittedUse: "Platform learning content",
        permissionEvidenceReference: " ",
        recordedByUserId: "staff-1",
        recordedAt,
      }),
    ).toThrow(ContentRightsInvariantError);
  });

  it("preserves the record and marks it revoked", () => {
    const rights = createContentRights({
      id: "rights-1",
      contentId: "content-1",
      version: {
        module: "curriculum",
        contentId: "lesson-1",
        versionId: "v1",
      },
      permittedUse: "Platform learning content",
      permissionEvidenceReference: "evidence-1",
      recordedByUserId: "staff-1",
      recordedAt,
    });

    expect(
      revokeContentRights(rights, new Date("2026-12-09T12:00:00Z")),
    ).toMatchObject({
      id: rights.id,
      status: "revoked",
      revokedAt: new Date("2026-12-09T12:00:00Z"),
    });
    expect(() =>
      revokeContentRights(
        revokeContentRights(rights, new Date("2026-12-09T12:00:00Z")),
        new Date("2026-12-10T12:00:00Z"),
      ),
    ).toThrow(ContentRightsInvariantError);
  });
});
