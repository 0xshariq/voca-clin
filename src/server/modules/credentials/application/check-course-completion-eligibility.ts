import type { CompletionEligibilityReader } from "../ports/completion-eligibility-reader";
import type { CredentialRepository } from "../ports/credential-repository";

export type CourseCompletionEligibilityReason =
  | "eligible"
  | "already-recorded"
  | "evidence-incomplete";

export type CourseCompletionEligibility = Readonly<{
  enrolmentId: string;
  curriculumId: string;
  curriculumVersion: number;
  curriculumTitle: string;
  completedAt: Date;
  requiredActivityCount: number;
  coveredActivityCount: number;
  credentialId: string | null;
  reason: CourseCompletionEligibilityReason;
}>;

export async function checkCourseCompletionEligibility(
  input: Readonly<{ learnerUserId: string; enrolmentId: string }>,
  dependencies: Readonly<{
    evidence: Pick<CompletionEligibilityReader, "findCompletedForLearner">;
    credentials: Pick<CredentialRepository, "findBySourceEnrolment">;
  }>,
): Promise<CourseCompletionEligibility | null> {
  const evidence = await dependencies.evidence.findCompletedForLearner({
    learnerUserId: input.learnerUserId,
    enrolmentId: input.enrolmentId,
  });
  if (!evidence) return null;
  const existing = await dependencies.credentials.findBySourceEnrolment({
    learnerUserId: evidence.learnerUserId,
    sourceEnrolmentId: evidence.enrolmentId,
  });
  const complete =
    evidence.requiredActivityCount > 0 &&
    evidence.coveredActivityCount >= evidence.requiredActivityCount;
  return Object.freeze({
    enrolmentId: evidence.enrolmentId,
    curriculumId: evidence.curriculumId,
    curriculumVersion: evidence.curriculumVersion,
    curriculumTitle: evidence.curriculumTitle,
    completedAt: evidence.completedAt,
    requiredActivityCount: evidence.requiredActivityCount,
    coveredActivityCount: evidence.coveredActivityCount,
    credentialId: existing?.id ?? null,
    reason: existing
      ? "already-recorded"
      : complete
        ? "eligible"
        : "evidence-incomplete",
  });
}

export async function listCourseCompletionEligibilities(
  learnerUserId: string,
  dependencies: Readonly<{
    evidence: Pick<CompletionEligibilityReader, "listCompletedForLearner">;
    credentials: Pick<CredentialRepository, "findBySourceEnrolment">;
  }>,
): Promise<readonly CourseCompletionEligibility[]> {
  const evidence =
    await dependencies.evidence.listCompletedForLearner(learnerUserId);
  const eligibilities = await Promise.all(
    evidence.map(async (item) => {
      const existing = await dependencies.credentials.findBySourceEnrolment({
        learnerUserId: item.learnerUserId,
        sourceEnrolmentId: item.enrolmentId,
      });
      const complete =
        item.requiredActivityCount > 0 &&
        item.coveredActivityCount >= item.requiredActivityCount;
      return Object.freeze({
        enrolmentId: item.enrolmentId,
        curriculumId: item.curriculumId,
        curriculumVersion: item.curriculumVersion,
        curriculumTitle: item.curriculumTitle,
        completedAt: item.completedAt,
        requiredActivityCount: item.requiredActivityCount,
        coveredActivityCount: item.coveredActivityCount,
        credentialId: existing?.id ?? null,
        reason: existing
          ? ("already-recorded" as const)
          : complete
            ? ("eligible" as const)
            : ("evidence-incomplete" as const),
      });
    }),
  );
  return Object.freeze(
    eligibilities.sort(
      (first, second) =>
        first.completedAt.getTime() - second.completedAt.getTime() ||
        first.enrolmentId.localeCompare(second.enrolmentId),
    ),
  );
}
