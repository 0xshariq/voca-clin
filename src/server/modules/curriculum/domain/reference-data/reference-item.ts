export const referenceDataCategories = [
  "language",
  "destination",
  "profession",
  "specialty",
  "cefr-level",
  "language-skill",
  "external-examination-framework",
] as const;

export type ReferenceDataCategory = (typeof referenceDataCategories)[number];

export const referenceItemStatuses = ["active", "inactive"] as const;
export type ReferenceItemStatus = (typeof referenceItemStatuses)[number];

export type ReferenceItem = Readonly<{
  id: string;
  category: ReferenceDataCategory;
  label: string;
  status: ReferenceItemStatus;
  sortOrder: number;
  parentId?: string;
  createdAt: Date;
  updatedAt: Date;
}>;

export type NewReferenceItem = Omit<ReferenceItem, "createdAt" | "updatedAt"> &
  Partial<Pick<ReferenceItem, "createdAt" | "updatedAt">>;

export class ReferenceItemInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReferenceItemInvariantError";
  }
}

export function createReferenceItem(
  input: NewReferenceItem,
  now = new Date(),
): ReferenceItem {
  const id = input.id.trim();
  const label = input.label.trim();

  if (!/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(id)) {
    throw new ReferenceItemInvariantError(
      "Reference item IDs must be stable, non-empty identifiers.",
    );
  }
  if (!label || label.length > 160) {
    throw new ReferenceItemInvariantError(
      "Reference item labels must contain between 1 and 160 characters.",
    );
  }
  if (!Number.isSafeInteger(input.sortOrder) || input.sortOrder < 0) {
    throw new ReferenceItemInvariantError(
      "Reference item sort order must be a non-negative integer.",
    );
  }
  if (input.parentId !== undefined && !input.parentId.trim()) {
    throw new ReferenceItemInvariantError(
      "A parent reference ID cannot be empty.",
    );
  }

  return {
    id,
    category: input.category,
    label,
    status: input.status,
    sortOrder: input.sortOrder,
    ...(input.parentId ? { parentId: input.parentId.trim() } : {}),
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  };
}
