import type { EntitlementGrant, GrantSource } from "./entitlement-grant";

export function createEntitlementGrant(
  input: Readonly<{
    id: string;
    subjectUserId: string;
    source: GrantSource;
    capabilities: readonly string[];
    startsAt: Date;
    endsAt?: Date | null;
  }>,
): EntitlementGrant {
  const capabilities = [
    ...new Set(input.capabilities.map((value) => value.trim()).filter(Boolean)),
  ];
  if (
    !input.id.trim() ||
    !input.subjectUserId.trim() ||
    capabilities.length === 0
  ) {
    throw new Error(
      "An entitlement grant requires an ID, subject, and capabilities.",
    );
  }
  if (capabilities.length !== input.capabilities.length) {
    throw new Error("Entitlement capabilities must be unique and non-empty.");
  }
  const subjectUserId = input.subjectUserId.trim();
  const source =
    input.source.kind === "personal"
      ? { ...input.source, userId: input.source.userId.trim() }
      : { ...input.source, organizationId: input.source.organizationId.trim() };
  if (source.kind === "personal" && source.userId !== subjectUserId) {
    throw new Error("Personal grants must be owned by their subject user.");
  }
  if (
    input.source.kind === "organization" &&
    !input.source.organizationId.trim()
  ) {
    throw new Error("Organization grants require an organization source.");
  }
  if (
    Number.isNaN(input.startsAt.getTime()) ||
    (input.endsAt && Number.isNaN(input.endsAt.getTime()))
  ) {
    throw new Error("Entitlement grant dates must be valid.");
  }
  const endsAt = input.endsAt ?? null;
  if (endsAt && endsAt <= input.startsAt)
    throw new Error("Entitlement grant must end after it starts.");
  return Object.freeze({
    id: input.id.trim(),
    subjectUserId,
    source: Object.freeze(source),
    capabilities: Object.freeze(capabilities),
    startsAt: input.startsAt,
    endsAt,
    revokedAt: null,
  });
}
