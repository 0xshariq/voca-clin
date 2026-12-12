import {
  createPublishedContentReference,
  type PublishedContentReference,
} from "./published-content-reference";

export type CurriculumNode = Readonly<{
  id: string;
  parentId: string | null;
  label: string;
  sortOrder: number;
  content: readonly PublishedContentReference[];
}>;

export class CurriculumNodeInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CurriculumNodeInvariantError";
  }
}

export function createCurriculumNode(
  input: Readonly<{
    id: string;
    parentId?: string | null;
    label: string;
    sortOrder: number;
    content?: readonly PublishedContentReference[];
  }>,
): CurriculumNode {
  const id = input.id.trim();
  const parentId = input.parentId?.trim() || null;
  const label = input.label.trim();

  if (!id || (parentId !== null && parentId === id) || !label) {
    throw new CurriculumNodeInvariantError(
      "Curriculum node identity, label, and parent must be valid.",
    );
  }
  if (!Number.isSafeInteger(input.sortOrder) || input.sortOrder < 0) {
    throw new CurriculumNodeInvariantError(
      "Curriculum node sort order must be a non-negative integer.",
    );
  }

  const content = (input.content ?? []).map(createPublishedContentReference);
  return Object.freeze({
    id,
    parentId,
    label,
    sortOrder: input.sortOrder,
    content: Object.freeze(content),
  });
}
