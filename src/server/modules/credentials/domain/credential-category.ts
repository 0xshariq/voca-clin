export const credentialCategories = [
  "vocaclin_course_completion",
  "vocaclin_language_proficiency",
  "institution_issued",
  "external_exam_body",
  "other_external",
] as const;

export type CredentialCategory = (typeof credentialCategories)[number];

export const credentialIssuingAuthorities = [
  "vocaclin",
  "institution",
  "external_exam_body",
  "original_external_issuer",
] as const;

export type CredentialIssuingAuthority =
  (typeof credentialIssuingAuthorities)[number];

export type CredentialReleaseAvailability =
  | "available"
  | "reserved"
  | "claim_only";

export type CredentialCategoryDefinition = Readonly<{
  category: CredentialCategory;
  label: string;
  issuingAuthority: CredentialIssuingAuthority;
  issuingAuthorityLabel: string;
  availability: CredentialReleaseAvailability;
  issuanceRelease: "R1" | "R3" | null;
  issuableInR1: boolean;
  externalClaim: boolean;
}>;

export const credentialCategoryDefinitions: Readonly<
  Record<CredentialCategory, CredentialCategoryDefinition>
> = Object.freeze({
  vocaclin_course_completion: Object.freeze({
    category: "vocaclin_course_completion",
    label: "VocaClin course-completion record",
    issuingAuthority: "vocaclin",
    issuingAuthorityLabel: "VocaClin",
    availability: "available",
    issuanceRelease: "R1",
    issuableInR1: true,
    externalClaim: false,
  }),
  vocaclin_language_proficiency: Object.freeze({
    category: "vocaclin_language_proficiency",
    label: "VocaClin language-proficiency credential",
    issuingAuthority: "vocaclin",
    issuingAuthorityLabel: "VocaClin",
    availability: "reserved",
    issuanceRelease: "R3",
    issuableInR1: false,
    externalClaim: false,
  }),
  institution_issued: Object.freeze({
    category: "institution_issued",
    label: "Institution-issued credential",
    issuingAuthority: "institution",
    issuingAuthorityLabel: "Institution",
    availability: "claim_only",
    issuanceRelease: null,
    issuableInR1: false,
    externalClaim: true,
  }),
  external_exam_body: Object.freeze({
    category: "external_exam_body",
    label: "External examining body credential",
    issuingAuthority: "external_exam_body",
    issuingAuthorityLabel: "External examining body",
    availability: "claim_only",
    issuanceRelease: null,
    issuableInR1: false,
    externalClaim: true,
  }),
  other_external: Object.freeze({
    category: "other_external",
    label: "Other external credential",
    issuingAuthority: "original_external_issuer",
    issuingAuthorityLabel: "Original external issuer",
    availability: "claim_only",
    issuanceRelease: null,
    issuableInR1: false,
    externalClaim: true,
  }),
});

export class CredentialCategoryUnavailableError extends Error {
  constructor(
    message = "This credential category is not available in this release.",
  ) {
    super(message);
    this.name = "CredentialCategoryUnavailableError";
  }
}

export function isIssuableInR1(category: CredentialCategory): boolean {
  return credentialCategoryDefinitions[category].issuableInR1;
}

export function isExternalClaimCategory(category: CredentialCategory): boolean {
  return credentialCategoryDefinitions[category].externalClaim;
}

export function requiresOriginalIssuerAuthority(
  category: CredentialCategory,
): boolean {
  const authority = credentialCategoryDefinitions[category].issuingAuthority;
  return (
    authority === "institution" ||
    authority === "external_exam_body" ||
    authority === "original_external_issuer"
  );
}

export function isAllowedIssuingAuthority(
  category: CredentialCategory,
  authority: CredentialIssuingAuthority,
): boolean {
  return credentialCategoryDefinitions[category].issuingAuthority === authority;
}

export function assertCategoryIssuableInR1(category: CredentialCategory): void {
  if (!isIssuableInR1(category)) {
    throw new CredentialCategoryUnavailableError(
      `${credentialCategoryDefinitions[category].label} cannot be issued in this release.`,
    );
  }
}
