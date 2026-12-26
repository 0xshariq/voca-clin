export const credentialClaimIssuerTypes = [
  "institution",
  "external_exam_body",
  "employer",
  "other",
] as const;

export type CredentialClaimIssuerType =
  (typeof credentialClaimIssuerTypes)[number];

export const credentialClaimIssuerTypeLabels: Readonly<
  Record<CredentialClaimIssuerType, string>
> = Object.freeze({
  institution: "Institution",
  external_exam_body: "External examining body",
  employer: "Employer",
  other: "Other issuer",
});

export const credentialClaimIssuerAuthorities: Readonly<
  Record<CredentialClaimIssuerType, string>
> = Object.freeze({
  institution:
    "The issuing institution remains the authority for this credential.",
  external_exam_body:
    "The external examining body remains the authority for this credential.",
  employer: "The issuing employer remains the authority for this credential.",
  other:
    "The original external issuer remains the authority for this credential.",
});

export const credentialClaimVerificationStatus =
  "self_reported_unverified" as const;

export type CredentialClaimVerificationStatus =
  typeof credentialClaimVerificationStatus;

export const credentialClaimFieldLimits = Object.freeze({
  issuerName: 120,
  credentialTitle: 160,
  reference: 200,
});

export const credentialClaimPerLearnerLimit = 50;

export function latestCredentialIssueDate(at: Date): string {
  // A learner's local calendar date can be one day ahead of the UTC date.
  return new Date(at.getTime() + 86_400_000).toISOString().slice(0, 10);
}

export type ExternalCredentialClaim = Readonly<{
  id: string;
  learnerUserId: string;
  issuerType: CredentialClaimIssuerType;
  issuerName: string;
  credentialTitle: string;
  issueDate: string | null;
  reference: string | null;
  verification: CredentialClaimVerificationStatus;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}>;

export class CredentialClaimInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CredentialClaimInvariantError";
  }
}

export class CredentialClaimConflictError extends Error {
  constructor() {
    super("The self-reported credential changed. Reload and retry.");
    this.name = "CredentialClaimConflictError";
  }
}

type ClaimDetails = Readonly<{
  issuerType: CredentialClaimIssuerType;
  issuerName: string;
  credentialTitle: string;
  issueDate?: string | null;
  reference?: string | null;
}>;

export function createCredentialClaim(
  input: ClaimDetails &
    Readonly<{ id: string; learnerUserId: string; at: Date }>,
): ExternalCredentialClaim {
  assertValidDate(input.at);
  const id = requireIdentifier(input.id, "Claim ID");
  const learnerUserId = requireIdentifier(input.learnerUserId, "Learner ID");
  const details = normalizeClaimDetails(input, input.at);
  return Object.freeze({
    id,
    learnerUserId,
    ...details,
    verification: credentialClaimVerificationStatus,
    revision: 0,
    createdAt: input.at,
    updatedAt: input.at,
  });
}

export function reviseCredentialClaim(
  claim: ExternalCredentialClaim,
  input: ClaimDetails & Readonly<{ expectedRevision: number; at: Date }>,
): ExternalCredentialClaim {
  assertValidDate(input.at);
  if (
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw new CredentialClaimInvariantError(
      "The expected claim revision must be a non-negative integer.",
    );
  }
  if (input.expectedRevision !== claim.revision) {
    throw new CredentialClaimConflictError();
  }
  const details = normalizeClaimDetails(input, input.at);
  return Object.freeze({
    ...claim,
    ...details,
    verification: credentialClaimVerificationStatus,
    revision: claim.revision + 1,
    updatedAt: input.at,
  });
}

function normalizeClaimDetails(
  input: ClaimDetails,
  at: Date,
): Pick<
  ExternalCredentialClaim,
  "issuerType" | "issuerName" | "credentialTitle" | "issueDate" | "reference"
> {
  if (
    !(credentialClaimIssuerTypes as readonly string[]).includes(
      input.issuerType,
    )
  ) {
    throw new CredentialClaimInvariantError(
      "Select a valid credential issuer type.",
    );
  }
  const issuerName = requireText(
    input.issuerName,
    "Issuer name",
    credentialClaimFieldLimits.issuerName,
  );
  const credentialTitle = requireText(
    input.credentialTitle,
    "Credential title",
    credentialClaimFieldLimits.credentialTitle,
  );
  const issueDate = normalizeIssueDate(input.issueDate, at);
  const reference = normalizeOptionalText(
    input.reference,
    "Reference",
    credentialClaimFieldLimits.reference,
  );
  return {
    issuerType: input.issuerType,
    issuerName,
    credentialTitle,
    issueDate,
    reference,
  };
}

function normalizeIssueDate(
  value: string | null | undefined,
  at: Date,
): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new CredentialClaimInvariantError(
      "Enter the issue date as YYYY-MM-DD.",
    );
  }
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== trimmed
  ) {
    throw new CredentialClaimInvariantError("The issue date is not valid.");
  }
  if (trimmed < "1950-01-01") {
    throw new CredentialClaimInvariantError(
      "The issue date cannot be earlier than 1950.",
    );
  }
  if (trimmed > latestCredentialIssueDate(at)) {
    throw new CredentialClaimInvariantError(
      "The issue date cannot be in the future.",
    );
  }
  return trimmed;
}

function normalizeOptionalText(
  value: string | null | undefined,
  label: string,
  maximum: number,
): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  if (trimmed.length > maximum) {
    throw new CredentialClaimInvariantError(
      `${label} must be ${maximum} characters or fewer.`,
    );
  }
  return trimmed;
}

function requireText(value: string, label: string, maximum: number): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maximum) {
    throw new CredentialClaimInvariantError(
      `${label} is required and must be ${maximum} characters or fewer.`,
    );
  }
  return trimmed;
}

function requireIdentifier(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized || normalized.length > 128) {
    throw new CredentialClaimInvariantError(`${label} must be valid.`);
  }
  return normalized;
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new CredentialClaimInvariantError("Claim date must be valid.");
  }
}
