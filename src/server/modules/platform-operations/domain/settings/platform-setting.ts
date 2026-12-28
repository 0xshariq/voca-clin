export const platformSettingKeys = [
  "support_contact_email",
  "support_contact_phone",
  "maintenance_notice_text",
  "maintenance_notice_visible",
  "operational_display_label",
] as const;
export type PlatformSettingKey = (typeof platformSettingKeys)[number];

export const platformSettingDescriptions: Readonly<
  Record<PlatformSettingKey, string>
> = {
  support_contact_email:
    "Verified support contact email address shown to users.",
  support_contact_phone:
    "Verified support contact phone number shown to users.",
  maintenance_notice_text:
    "Informational maintenance notice text. Not a platform shutdown control.",
  maintenance_notice_visible:
    "Whether the informational maintenance notice is displayed.",
  operational_display_label:
    "Approved operational display label used in staff workspaces.",
};

/**
 * These remain controlled by code, policy and approval workflows and can never
 * be changed through generic platform settings.
 */
export const protectedSettingConcepts = [
  "mfa-requirements",
  "session-security-limits",
  "permission-definitions",
  "legal-policies",
  "approval-requirements",
  "secrets-and-credentials",
  "commercial-entitlement-rules",
  "data-retention-and-privacy-policies",
] as const;

export type PlatformSettingEntry = Readonly<{
  id: string;
  key: PlatformSettingKey;
  value: string;
  previousValue: string | null;
  approvalRequestId: string;
  appliedByUserId: string;
  appliedAt: Date;
}>;

export class PlatformSettingInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformSettingInvariantError";
  }
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9 ()-]{6,24}$/;

export function isPlatformSettingKey(
  value: string,
): value is PlatformSettingKey {
  return (platformSettingKeys as readonly string[]).includes(value);
}

export function validatePlatformSettingValue(
  key: PlatformSettingKey,
  rawValue: string,
): string {
  const value = rawValue.trim();
  switch (key) {
    case "support_contact_email":
      if (!emailPattern.test(value) || value.length > 254) {
        throw new PlatformSettingInvariantError(
          "The support contact email must be a valid address.",
        );
      }
      return value.toLowerCase();
    case "support_contact_phone":
      if (!phonePattern.test(value)) {
        throw new PlatformSettingInvariantError(
          "The support contact phone must be a plausible international number.",
        );
      }
      return value;
    case "maintenance_notice_text":
      if (!value || value.length > 500) {
        throw new PlatformSettingInvariantError(
          "The maintenance notice must be non-empty and at most 500 characters.",
        );
      }
      return value;
    case "maintenance_notice_visible":
      if (value !== "true" && value !== "false") {
        throw new PlatformSettingInvariantError(
          "The maintenance notice visibility flag must be true or false.",
        );
      }
      return value;
    case "operational_display_label":
      if (!value || value.length > 120) {
        throw new PlatformSettingInvariantError(
          "An operational display label must be non-empty and at most 120 characters.",
        );
      }
      return value;
  }
}

export function createPlatformSettingChange(
  input: Readonly<{
    id: string;
    key: string;
    value: string;
    previousValue: string | null;
    approvalRequestId: string;
    appliedByUserId: string;
    appliedAt: Date;
  }>,
): PlatformSettingEntry {
  if (!isPlatformSettingKey(input.key)) {
    throw new PlatformSettingInvariantError(
      "The setting is not an approved editable operational setting.",
    );
  }
  if (!input.id.trim() || !input.approvalRequestId.trim()) {
    throw new PlatformSettingInvariantError(
      "A configuration change requires an approved approval request.",
    );
  }
  if (
    !input.appliedByUserId.trim() ||
    Number.isNaN(input.appliedAt.getTime())
  ) {
    throw new PlatformSettingInvariantError(
      "A configuration change requires an actor and valid time.",
    );
  }
  return Object.freeze({
    id: input.id,
    key: input.key,
    value: validatePlatformSettingValue(input.key, input.value),
    previousValue: input.previousValue,
    approvalRequestId: input.approvalRequestId,
    appliedByUserId: input.appliedByUserId,
    appliedAt: new Date(input.appliedAt.getTime()),
  });
}

export function resolveEffectiveSettings(
  entries: readonly PlatformSettingEntry[],
): Readonly<Partial<Record<PlatformSettingKey, PlatformSettingEntry>>> {
  const effective: Partial<Record<PlatformSettingKey, PlatformSettingEntry>> =
    {};
  const ordered = [...entries].sort(
    (left, right) => left.appliedAt.getTime() - right.appliedAt.getTime(),
  );
  for (const entry of ordered) {
    effective[entry.key] = entry;
  }
  return Object.freeze(effective);
}
