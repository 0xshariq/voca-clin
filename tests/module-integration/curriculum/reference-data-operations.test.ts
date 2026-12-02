import { describe, expect, it, vi } from "vitest";
import { listReferenceItems } from "@/server/modules/curriculum/application/reference-data/list-reference-items";
import type { ReferenceDataRepository } from "@/server/modules/curriculum/ports/reference-data-repository";

describe("reference data operations", () => {
  it("returns only the selected category from the canonical repository", async () => {
    const repository: ReferenceDataRepository = {
      listActiveByCategory: vi.fn().mockResolvedValue([]),
      findActiveById: vi.fn().mockResolvedValue(null),
    };

    await expect(
      listReferenceItems("profession", { repository }),
    ).resolves.toEqual([]);
    expect(repository.listActiveByCategory).toHaveBeenCalledWith("profession");
  });
});
