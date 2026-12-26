import {
  assertCategoryIssuableInR1,
  type CredentialCategory,
  type CredentialIssuingAuthority,
  credentialCategoryDefinitions,
  isAllowedIssuingAuthority,
} from "./credential-category";
import {
  type CredentialHistoryEvent,
  createCorrectedCredentialEvent,
  createStatusChangedCredentialEvent,
} from "./credential-history";
import {
  assertCredentialStatusTransition,
  type CredentialStatus,
} from "./credential-status";

export const courseCompletionEvidence = "course_completion_only" as const;
export const credentialDisplayTitleMaxLength = 200;

export type CourseCompletionSource = Readonly<{
  enrolmentId: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string;
}>;

export type CourseCompletionCredential = Readonly<{
  id: string;
  learnerUserId: string;
  category: "vocaclin_course_completion";
  issuingAuthority: "vocaclin";
  status: CredentialStatus;
  displayTitle: string;
  completionSource: CourseCompletionSource;
  evidence: typeof courseCompletionEvidence;
  issuedAt: Date;
  updatedAt: Date;
  revision: number;
}>;

export class CredentialInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CredentialInvariantError";
  }
}

export function createCourseCompletionCredential(
  input: Readonly<{
    id: string;
    learnerUserId: string;
    enrolmentId: string;
    curriculumId: string;
    curriculumVersion: number;
    curriculumTitle: string;
    completedAt: Date;
    issuedAt: Date;
  }>,
): CourseCompletionCredential {
  assertCategoryIssuableInR1("vocaclin_course_completion");
  const category: CredentialCategory = "vocaclin_course_completion";
  const issuingAuthority: CredentialIssuingAuthority = "vocaclin";
  if (!isAllowedIssuingAuthority(category, issuingAuthority)) {
    throw new CredentialInvariantError(
      "A VocaClin completion record requires VocaClin as its issuing authority.",
    );
  }
  if (Number.isNaN(input.completedAt.getTime())) {
    throw new CredentialInvariantError("Completion time must be valid.");
  }
  if (Number.isNaN(input.issuedAt.getTime())) {
    throw new CredentialInvariantError("Issuance time must be valid.");
  }
  if (input.issuedAt.getTime() < input.completedAt.getTime()) {
    throw new CredentialInvariantError(
      "A completion record cannot be issued before the course was completed.",
    );
  }
  if (
    !Number.isSafeInteger(input.curriculumVersion) ||
    input.curriculumVersion < 1
  ) {
    throw new CredentialInvariantError(
      "Curriculum version must be a positive integer.",
    );
  }
  const curriculumTitle = input.curriculumTitle.trim();
  if (!curriculumTitle) {
    throw new CredentialInvariantError(
      "A completion record requires the completed course title.",
    );
  }

  return Object.freeze({
    id: requireIdentifier(input.id, "Credential ID"),
    learnerUserId: requireIdentifier(input.learnerUserId, "Learner ID"),
    category: "vocaclin_course_completion",
    issuingAuthority: "vocaclin",
    status: "active",
    displayTitle: normalizeDisplayTitle(curriculumTitle),
    completionSource: Object.freeze({
      enrolmentId: requireIdentifier(input.enrolmentId, "Enrolment ID"),
      curriculumId: requireIdentifier(input.curriculumId, "Curriculum ID"),
      curriculumVersion: input.curriculumVersion,
      curriculumTitle: normalizeDisplayTitle(curriculumTitle),
    }),
    evidence: courseCompletionEvidence,
    issuedAt: input.issuedAt,
    updatedAt: input.issuedAt,
    revision: 0,
  });
}

export function changeCourseCompletionCredentialStatus(
  credential: CourseCompletionCredential,
  input: Readonly<{
    to: CredentialStatus;
    actorUserId: string;
    reason: string;
    eventId: string;
    at: Date;
  }>,
): Readonly<{
  credential: CourseCompletionCredential;
  event: CredentialHistoryEvent;
}> {
  assertAdministrableCredential(credential);
  assertValidDate(input.at);
  assertCredentialStatusTransition(credential.status, input.to);
  const next = Object.freeze({
    ...credential,
    status: input.to,
    revision: credential.revision + 1,
    updatedAt: input.at,
  });
  const event = createStatusChangedCredentialEvent({
    id: input.eventId,
    credentialId: credential.id,
    sequence: next.revision + 1,
    actorUserId: input.actorUserId,
    reason: input.reason,
    from: credential.status,
    to: input.to,
    at: input.at,
  });
  return Object.freeze({ credential: next, event });
}

export function correctCourseCompletionCredential(
  credential: CourseCompletionCredential,
  input: Readonly<{
    displayTitle: string;
    actorUserId: string;
    reason: string;
    eventId: string;
    at: Date;
  }>,
): Readonly<{
  credential: CourseCompletionCredential;
  event: CredentialHistoryEvent;
}> {
  assertAdministrableCredential(credential);
  assertValidDate(input.at);
  const displayTitle = normalizeDisplayTitle(input.displayTitle);
  if (displayTitle === credential.displayTitle) {
    throw new CredentialInvariantError(
      "The correction must change the recorded display title.",
    );
  }
  const next = Object.freeze({
    ...credential,
    displayTitle,
    revision: credential.revision + 1,
    updatedAt: input.at,
  });
  const event = createCorrectedCredentialEvent({
    id: input.eventId,
    credentialId: credential.id,
    sequence: next.revision + 1,
    actorUserId: input.actorUserId,
    reason: input.reason,
    previousDisplayTitle: credential.displayTitle,
    newDisplayTitle: displayTitle,
    at: input.at,
  });
  return Object.freeze({ credential: next, event });
}

export function assertAdministrableCredential(
  credential: Pick<CourseCompletionCredential, "category" | "issuingAuthority">,
): void {
  const definition = credentialCategoryDefinitions[credential.category];
  if (
    credential.category !== "vocaclin_course_completion" ||
    credential.issuingAuthority !== "vocaclin" ||
    definition.issuingAuthority !== credential.issuingAuthority
  ) {
    throw new CredentialInvariantError(
      "Only VocaClin-issued completion records can be administered by VocaClin.",
    );
  }
}

export function normalizeDisplayTitle(value: string): string {
  const normalized = value
    .trim()
    .slice(0, credentialDisplayTitleMaxLength)
    .trim();
  if (!normalized) {
    throw new CredentialInvariantError(
      "A credential display title is required.",
    );
  }
  return normalized;
}

function requireIdentifier(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized || normalized.length > 128) {
    throw new CredentialInvariantError(`${label} must be valid.`);
  }
  return normalized;
}

function assertValidDate(date: Date): void {
  if (Number.isNaN(date.getTime())) {
    throw new CredentialInvariantError("Credential date must be valid.");
  }
}
