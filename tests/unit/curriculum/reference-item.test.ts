import { describe, expect, it } from "vitest";
import {
  createReferenceItem,
  referenceDataCategories,
} from "@/server/modules/curriculum/domain/reference-data/reference-item";

describe("curriculum reference data", () => {
  it("defines supported categories without adding launch values", () => {
    expect(referenceDataCategories).toEqual([
      "language",
      "destination",
      "profession",
      "specialty",
      "cefr-level",
      "language-skill",
      "external-examination-framework",
    ]);
  });

  it("normalizes stable IDs and labels", () => {
    const item = createReferenceItem({
      id: "  example-profession  ",
      category: "profession",
      label: "  Example profession  ",
      status: "inactive",
      sortOrder: 0,
    });

    expect(item.id).toBe("example-profession");
    expect(item.label).toBe("Example profession");
    expect(item.status).toBe("inactive");
  });

  it("rejects unstable identifiers, empty labels, and invalid ordering", () => {
    const base = {
      id: "profession-1",
      category: "profession" as const,
      label: "Registered professional",
      status: "active" as const,
      sortOrder: 0,
    };

    expect(() => createReferenceItem({ ...base, id: " " })).toThrow(
      "stable, non-empty identifiers",
    );
    expect(() => createReferenceItem({ ...base, label: " " })).toThrow(
      "between 1 and 160 characters",
    );
    expect(() => createReferenceItem({ ...base, sortOrder: -1 })).toThrow(
      "non-negative integer",
    );
  });
});
