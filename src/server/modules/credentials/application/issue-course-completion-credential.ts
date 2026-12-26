import { randomBytes } from "node:crypto";
import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import {
  type CourseCompletionCredential,
  createCourseCompletionCredential,
} from "../domain/credential";
import { createIssuedCredentialEvent } from "../domain/credential-history";
import type { CompletionEligibilityReader } from "../ports/completion-eligibility-reader";
import type { CredentialRepository } from "../ports/credential-repository";
import { mapCredentialError } from "./credentials-errors";

type IssueDependencies = Readonly<{
  evidence: Pick<CompletionEligibilityReader, "findCompletedForLearner">;
  credentials: Pick<
    CredentialRepository,
    "findBySourceEnrolment" | "createOrGetIssued"
  >;
  now?: () => Date;
  createId?: () => string;
}>;

const createObjectIdHex = () => randomBytes(12).toString("hex");

export async function issueCourseCompletionCredential(
  input: Readonly<{ learnerUserId: string; enrolmentId: string }>,
  dependencies: IssueDependencies,
): Promise<
  Readonly<{ credential: CourseCompletionCredential; created: boolean }>
> {
  const learnerUserId = input.learnerUserId.trim();
  const enrolmentId = input.enrolmentId.trim();
  if (!learnerUserId || !enrolmentId) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "A learner and completed course are required to record a completion.",
    );
  }
  const evidence = await dependencies.evidence.findCompletedForLearner({
    learnerUserId,
    enrolmentId,
  });
  if (!evidence) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "No completed course was found for this record.",
    );
  }
  if (
    evidence.requiredActivityCount < 1 ||
    evidence.coveredActivityCount < evidence.requiredActivityCount
  ) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "The course completion evidence is incomplete, so no record can be created.",
    );
  }

  const existing = await dependencies.credentials.findBySourceEnrolment({
    learnerUserId: evidence.learnerUserId,
    sourceEnrolmentId: evidence.enrolmentId,
  });
  if (existing) return Object.freeze({ credential: existing, created: false });

  const now = dependencies.now?.() ?? new Date();
  const createId = dependencies.createId ?? createObjectIdHex;
  try {
    const credential = createCourseCompletionCredential({
      id: createId(),
      learnerUserId: evidence.learnerUserId,
      enrolmentId: evidence.enrolmentId,
      curriculumId: evidence.curriculumId,
      curriculumVersion: evidence.curriculumVersion,
      curriculumTitle: evidence.curriculumTitle,
      completedAt: evidence.completedAt,
      issuedAt: now,
    });
    const issuedEvent = createIssuedCredentialEvent({
      id: createId(),
      credentialId: credential.id,
      sequence: 1,
      at: now,
    });
    return await dependencies.credentials.createOrGetIssued({
      credential,
      issuedEvent,
    });
  } catch (error) {
    return mapCredentialError(error);
  }
}
