import { describe, expect, it } from "vitest";
import {
  CurriculumInvariantError,
  createCurriculum,
  reviseCurriculumStructure,
  transitionCurriculum,
} from "@/server/modules/curriculum/domain/curriculum/curriculum";
import { createCurriculumNode } from "@/server/modules/curriculum/domain/curriculum/curriculum-node";

const at = new Date("2026-12-08T12:00:00.000Z");

describe("curriculum hierarchy", () => {
  it("accepts a valid hierarchy and preserves published content versions", () => {
    const curriculum = createCurriculum({
      id: "curriculum-1",
      name: "Healthcare English",
      referenceIds: { language: "en" },
      createdByUserId: "staff-1",
      createdAt: at,
      nodes: [
        createCurriculumNode({
          id: "unit-1",
          label: "Communication",
          sortOrder: 0,
        }),
        createCurriculumNode({
          id: "lesson-1",
          parentId: "unit-1",
          label: "Patient introduction",
          sortOrder: 0,
          content: [
            {
              module: "learning",
              contentId: "lesson-42",
              versionId: "version-3",
            },
          ],
        }),
      ],
    });

    expect(curriculum.nodes[1]?.content[0]?.versionId).toBe("version-3");
  });

  it("rejects duplicate IDs, missing parents, and cycles", () => {
    expect(() =>
      createCurriculum({
        id: "curriculum-1",
        name: "Invalid",
        createdByUserId: "staff-1",
        createdAt: at,
        nodes: [
          createCurriculumNode({ id: "node-1", label: "One", sortOrder: 0 }),
          createCurriculumNode({
            id: "node-1",
            label: "Duplicate",
            sortOrder: 1,
          }),
        ],
      }),
    ).toThrow(CurriculumInvariantError);
    expect(() =>
      createCurriculum({
        id: "curriculum-2",
        name: "Invalid",
        createdByUserId: "staff-1",
        createdAt: at,
        nodes: [
          createCurriculumNode({
            id: "node-1",
            parentId: "missing",
            label: "One",
            sortOrder: 0,
          }),
        ],
      }),
    ).toThrow(CurriculumInvariantError);
    expect(() =>
      createCurriculum({
        id: "curriculum-3",
        name: "Invalid",
        createdByUserId: "staff-1",
        createdAt: at,
        nodes: [
          createCurriculumNode({
            id: "node-1",
            parentId: "node-2",
            label: "One",
            sortOrder: 0,
          }),
          createCurriculumNode({
            id: "node-2",
            parentId: "node-1",
            label: "Two",
            sortOrder: 0,
          }),
        ],
      }),
    ).toThrow(CurriculumInvariantError);
  });

  it("validates explicit prerequisite references independently of hierarchy", () => {
    expect(() =>
      createCurriculum({
        id: "curriculum-prereq-missing",
        name: "Missing prerequisite",
        createdByUserId: "staff-1",
        createdAt: at,
        nodes: [
          createCurriculumNode({
            id: "lesson-1",
            label: "One",
            sortOrder: 0,
            prerequisiteNodeIds: ["missing"],
          }),
        ],
      }),
    ).toThrow(CurriculumInvariantError);

    expect(() =>
      createCurriculum({
        id: "curriculum-prereq-cycle",
        name: "Prerequisite cycle",
        createdByUserId: "staff-1",
        createdAt: at,
        nodes: [
          createCurriculumNode({
            id: "lesson-1",
            label: "One",
            sortOrder: 0,
            prerequisiteNodeIds: ["lesson-2"],
          }),
          createCurriculumNode({
            id: "lesson-2",
            label: "Two",
            sortOrder: 1,
            prerequisiteNodeIds: ["lesson-1"],
          }),
        ],
      }),
    ).toThrow("Curriculum prerequisites cannot contain cycles.");
  });

  it("creates a new draft version instead of modifying a published curriculum", () => {
    const draft = createCurriculum({
      id: "curriculum-1",
      name: "Published",
      createdByUserId: "staff-1",
      createdAt: at,
    });
    const published = transitionCurriculum(draft, "published", at);

    const revised = reviseCurriculumStructure(published, { nodes: [], at });
    expect(revised).toMatchObject({
      id: published.id,
      version: published.version + 1,
      status: "draft",
    });
    expect(published.status).toBe("published");
  });
});
