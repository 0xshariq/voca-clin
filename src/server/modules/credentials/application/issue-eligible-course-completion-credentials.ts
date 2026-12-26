import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { CourseCompletionCredential } from "../domain/credential";
import type { CompletionEligibilityReader } from "../ports/completion-eligibility-reader";
import type { CredentialRepository } from "../ports/credential-repository";
import { issueCourseCompletionCredential } from "./issue-course-completion-credential";

export async function issueEligibleCourseCompletionCredentials(
  input: Readonly<{ learnerUserId: string }>,
  dependencies: Readonly<{
    evidence: CompletionEligibilityReader;
    credentials: Pick<
      CredentialRepository,
      "findBySourceEnrolment" | "createOrGetIssued"
    >;
    now?: () => Date;
    createId?: () => string;
  }>,
): Promise<
  Readonly<{
    issued: readonly CourseCompletionCredential[];
    existing: readonly CourseCompletionCredential[];
  }>
> {
  const learnerUserId = input.learnerUserId.trim();
  if (!learnerUserId) {
    throw new ApplicationError(
      applicationErrorCodes.validation,
      "An authenticated learner is required.",
    );
  }
  const evidence =
    await dependencies.evidence.listCompletedForLearner(learnerUserId);
  const issued: CourseCompletionCredential[] = [];
  const existing: CourseCompletionCredential[] = [];
  for (const item of [...evidence].sort(
    (first, second) =>
      first.completedAt.getTime() - second.completedAt.getTime() ||
      first.enrolmentId.localeCompare(second.enrolmentId),
  )) {
    if (
      item.requiredActivityCount < 1 ||
      item.coveredActivityCount < item.requiredActivityCount
    ) {
      continue;
    }
    const result = await issueCourseCompletionCredential(
      {
        learnerUserId,
        enrolmentId: item.enrolmentId,
      },
      dependencies,
    );
    (result.created ? issued : existing).push(result.credential);
  }
  return Object.freeze({
    issued: Object.freeze(issued),
    existing: Object.freeze(existing),
  });
}
