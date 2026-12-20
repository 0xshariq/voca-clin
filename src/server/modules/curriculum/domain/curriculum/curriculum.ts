import {
  type ReferenceDataCategory,
  referenceDataCategories,
} from "../reference-data/reference-item";
import { type CurriculumNode, createCurriculumNode } from "./curriculum-node";

export type CurriculumReferenceIds = Readonly<
  Partial<Record<ReferenceDataCategory, string>>
>;
export type CurriculumStatus =
  | "draft"
  | "published"
  | "unpublished"
  | "retired";

export type Curriculum = Readonly<{
  id: string;
  version: number;
  name: string;
  referenceIds: CurriculumReferenceIds;
  nodes: readonly CurriculumNode[];
  status: CurriculumStatus;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export class CurriculumInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CurriculumInvariantError";
  }
}

export function createCurriculum(
  input: Readonly<{
    id: string;
    name: string;
    referenceIds?: CurriculumReferenceIds;
    nodes?: readonly CurriculumNode[];
    createdByUserId: string;
    createdAt: Date;
  }>,
): Curriculum {
  const id = input.id.trim();
  const name = input.name.trim();
  const createdByUserId = input.createdByUserId.trim();
  if (!id || !name || !createdByUserId) {
    throw new CurriculumInvariantError(
      "Curriculum identity, name, and creator are required.",
    );
  }
  if (Number.isNaN(input.createdAt.getTime())) {
    throw new CurriculumInvariantError(
      "Curriculum creation time must be valid.",
    );
  }

  const nodes = normalizeNodes(input.nodes ?? []);
  validateHierarchy(nodes);

  return Object.freeze({
    id,
    version: 1,
    name,
    referenceIds: normalizeReferenceIds(input.referenceIds ?? {}),
    nodes: Object.freeze(nodes),
    status: "draft",
    createdByUserId,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}

export function reviseCurriculumStructure(
  curriculum: Curriculum,
  input: Readonly<{
    name?: string;
    referenceIds?: CurriculumReferenceIds;
    nodes: readonly CurriculumNode[];
    at: Date;
  }>,
): Curriculum {
  if (curriculum.status === "retired") {
    throw new CurriculumInvariantError(
      "A retired curriculum cannot be revised.",
    );
  }
  if (Number.isNaN(input.at.getTime())) {
    throw new CurriculumInvariantError("Curriculum update time must be valid.");
  }

  const nodes = normalizeNodes(input.nodes);
  validateHierarchy(nodes);
  return Object.freeze({
    ...curriculum,
    version: curriculum.version + 1,
    name: input.name?.trim() || curriculum.name,
    referenceIds: normalizeReferenceIds(
      input.referenceIds ?? curriculum.referenceIds,
    ),
    nodes: Object.freeze(nodes),
    status: "draft",
    updatedAt: input.at,
  });
}

export function transitionCurriculum(
  curriculum: Curriculum,
  status: CurriculumStatus,
  at: Date,
): Curriculum {
  if (Number.isNaN(at.getTime())) {
    throw new CurriculumInvariantError("Curriculum update time must be valid.");
  }
  const allowedTransitions: Readonly<
    Record<CurriculumStatus, readonly CurriculumStatus[]>
  > = {
    draft: ["published", "retired"],
    published: ["unpublished", "retired"],
    unpublished: ["retired"],
    retired: [],
  };
  if (!allowedTransitions[curriculum.status].includes(status)) {
    throw new CurriculumInvariantError(
      `Curriculum cannot transition from ${curriculum.status} to ${status}.`,
    );
  }
  return Object.freeze({ ...curriculum, status, updatedAt: at });
}

function normalizeNodes(
  nodes: readonly CurriculumNode[],
): readonly CurriculumNode[] {
  return nodes.map((node) =>
    createCurriculumNode({
      id: node.id,
      parentId: node.parentId,
      label: node.label,
      sortOrder: node.sortOrder,
      prerequisiteNodeIds: node.prerequisiteNodeIds,
      content: node.content,
    }),
  );
}

function normalizeReferenceIds(
  referenceIds: CurriculumReferenceIds,
): CurriculumReferenceIds {
  const normalized: Partial<Record<ReferenceDataCategory, string>> = {};
  for (const [category, id] of Object.entries(referenceIds)) {
    if (!isReferenceDataCategory(category)) {
      throw new CurriculumInvariantError(
        `Unsupported curriculum reference category ${category}.`,
      );
    }
    const value = id?.trim();
    if (value) {
      normalized[category] = value;
    } else if (id !== undefined) {
      throw new CurriculumInvariantError(
        "Curriculum reference IDs cannot be empty.",
      );
    }
  }
  return Object.freeze(normalized);
}

function isReferenceDataCategory(
  value: string,
): value is ReferenceDataCategory {
  return (referenceDataCategories as readonly string[]).includes(value);
}

function validateHierarchy(nodes: readonly CurriculumNode[]): void {
  const nodesById = new Map<string, CurriculumNode>();
  for (const node of nodes) {
    if (nodesById.has(node.id)) {
      throw new CurriculumInvariantError(
        `Curriculum node ID ${node.id} is duplicated.`,
      );
    }
    nodesById.set(node.id, node);
  }

  for (const node of nodes) {
    if (node.parentId && !nodesById.has(node.parentId)) {
      throw new CurriculumInvariantError(
        `Curriculum parent ${node.parentId} does not exist.`,
      );
    }
    for (const prerequisiteId of node.prerequisiteNodeIds) {
      if (!nodesById.has(prerequisiteId)) {
        throw new CurriculumInvariantError(
          `Curriculum prerequisite ${prerequisiteId} does not exist.`,
        );
      }
    }
  }

  validatePrerequisiteAcyclic(nodesById);
  const checked = new Set<string>();
  const visiting = new Set<string>();
  for (const node of nodes) {
    let currentId: string | null = node.id;
    const path: string[] = [];
    while (currentId && !checked.has(currentId)) {
      if (visiting.has(currentId)) {
        throw new CurriculumInvariantError(
          "Curriculum hierarchy cannot contain cycles.",
        );
      }
      visiting.add(currentId);
      path.push(currentId);
      currentId = nodesById.get(currentId)?.parentId ?? null;
    }
    for (const checkedId of path) {
      visiting.delete(checkedId);
      checked.add(checkedId);
    }
  }

  function validatePrerequisiteAcyclic(
    nodesById: ReadonlyMap<string, CurriculumNode>,
  ): void {
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const visit = (nodeId: string) => {
      if (visiting.has(nodeId)) {
        throw new CurriculumInvariantError(
          "Curriculum prerequisites cannot contain cycles.",
        );
      }
      if (visited.has(nodeId)) return;
      visiting.add(nodeId);
      for (const prerequisiteId of nodesById.get(nodeId)?.prerequisiteNodeIds ??
        []) {
        visit(prerequisiteId);
      }
      visiting.delete(nodeId);
      visited.add(nodeId);
    };
    for (const nodeId of nodesById.keys()) visit(nodeId);
  }
}
