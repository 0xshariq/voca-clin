import {
  DeadlineDateFormatError,
  kolkataDateOnlyEndInclusive,
  kolkataDateOnlyStart,
} from "@/server/modules/organizations";

export type SelectedAssignmentResource = Readonly<{
  module: "curriculum" | "examinations";
  owner: "platform" | "organization";
  ownerId: string;
  resourceId: string;
  versionId: string;
}>;

export function resourceSelectionKey(
  resource: Readonly<{
    module: string;
    owner: string;
    ownerId: string | null;
    resourceId: string;
    versionId: string;
  }>,
): string {
  return [
    resource.module,
    resource.owner,
    resource.owner === "organization" ? (resource.ownerId ?? "") : "",
    resource.resourceId,
    resource.versionId,
  ].join("::");
}

/**
 * Parses a resource option selected from the assignable resource list. Only
 * option ids produced server-side are expected; malformed values are rejected.
 */
export function parseResourceSelection(
  value: FormDataEntryValue | null,
): SelectedAssignmentResource | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const parts = value.split("::");
  if (parts.length !== 5) return null;
  const [module, owner, ownerId, resourceId, versionId] = parts;
  if (module !== "curriculum" && module !== "examinations") return null;
  if (owner !== "platform" && owner !== "organization") return null;
  if (
    !resourceId ||
    !versionId ||
    resourceId.length > 120 ||
    versionId.length > 120
  )
    return null;
  if (owner === "organization" && !ownerId) return null;
  return {
    module,
    owner,
    ownerId: owner === "organization" ? ownerId : "",
    resourceId,
    versionId,
  };
}

export function parseDateOnlyField(
  value: FormDataEntryValue | null,
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

export function parseOptionalAttemptLimit(
  value: FormDataEntryValue | null,
): number | null | "invalid" {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return "invalid";
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : "invalid";
}

export function resolveAssignmentDates(input: {
  availableFromDate: string | null;
  dueAtDate: string | null;
}): Readonly<{ availableFrom: Date | null; dueAt: Date | null }> {
  try {
    return {
      availableFrom: input.availableFromDate
        ? kolkataDateOnlyStart(input.availableFromDate)
        : null,
      dueAt: input.dueAtDate
        ? kolkataDateOnlyEndInclusive(input.dueAtDate)
        : null,
    };
  } catch (error) {
    if (error instanceof DeadlineDateFormatError) throw error;
    throw error;
  }
}
