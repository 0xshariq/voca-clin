import "server-only";
import { CredentialMongoRepository } from "../../modules/credentials";
import { EvaluationMongoRepository } from "../../modules/evaluation";
import { readAttemptResponses } from "../../modules/examinations";
import { LearningEnrolmentMongoRepository } from "../../modules/learning";
import {
  authorizePrivilegedLearnerDataAccess,
  evaluateEmergencyAccessGrant,
} from "../../modules/platform-operations";
import { getPlatformOperationsRuntime } from "./platform-operations";
import { evaluateCurrentStaffAccess } from "./staff-access";

export async function readProtectedRecord(grantId: string, emergency: boolean) {
  const context = await evaluateCurrentStaffAccess(
    emergency ? "emergency_access.invoke" : "privileged_access.request",
    { sensitive: true },
  );
  if (context.outcome.status !== "authorized") return null;
  const actorUserId = context.outcome.actor.userId;
  const runtime = await getPlatformOperationsRuntime();
  const grant = emergency
    ? await runtime.privilegedAccess.findEmergencyGrantById(grantId)
    : await runtime.privilegedAccess.findGrantById(grantId);
  const deny = async () => {
    await runtime.recordProtectedDenial(actorUserId, grantId, emergency);
    return null;
  };
  if (!grant?.target || !grant.caseId) return deny();
  const { category, target } = grant;
  const { resourceId, learnerUserId, organizationId } = target;
  const input = { grantId, actorUserId, category, target };
  const decision = emergency
    ? await evaluateEmergencyAccessGrant(input, runtime.privilegedDeps)
    : await authorizePrivilegedLearnerDataAccess(
        { ...input, operation: "view" },
        runtime.privilegedDeps,
      );
  const item = decision.allowed
    ? await runtime.trustSafetyRepository.findCaseById(grant.caseId)
    : null;
  const reports =
    item && item.status !== "closed"
      ? await Promise.all(
          item.reportIds.map((id) =>
            runtime.trustSafetyRepository.findReportById(id),
          ),
        )
      : [];
  const related = reports.some(
    (report) =>
      report?.reporterOrganizationId === organizationId &&
      (report.subjectReference === learnerUserId ||
        (report.reporterUserId === learnerUserId &&
          report.subjectReference === resourceId)),
  );
  const support = context.staff?.roles.includes("support_specialist");
  const allowed =
    decision.allowed &&
    related &&
    item?.leadInvestigatorUserId !==
      ("approverUserId" in grant ? grant.approverUserId : undefined) &&
    (!support || item?.leadInvestigatorUserId === actorUserId);
  if (!allowed) return deny();
  let data: unknown = null;
  if (category === "B" && !organizationId && resourceId === learnerUserId) {
    const user = await runtime.identity.unitOfWork.findUser(learnerUserId);
    if (user) data = { id: user.id, status: user.status };
  }
  if (category === "C") {
    const enrolment = await new LearningEnrolmentMongoRepository(
      runtime.database,
    ).findByIdForLearner({ learnerUserId, enrolmentId: resourceId });
    if (
      enrolment &&
      (enrolment.context.kind === "institutional"
        ? enrolment.context.organizationId
        : null) === organizationId
    ) {
      data = {
        curriculumId: enrolment.curriculumId,
        status: enrolment.status,
        enrolledAt: enrolment.enrolledAt,
      };
    }
  }
  if (category === "D") {
    const attempt = await readAttemptResponses(
      runtime.database,
      learnerUserId,
      resourceId,
      organizationId,
    );
    if (attempt) {
      const result = await new EvaluationMongoRepository(
        runtime.database,
      ).getForLearner(learnerUserId, resourceId);
      data = {
        status: attempt.status,
        answers: attempt.state.answers,
        result:
          result?.status === "released"
            ? { correct: result.correctItems, evaluated: result.evaluatedItems }
            : null,
      };
    } else if (!organizationId) {
      const credential = await new CredentialMongoRepository(
        runtime.database,
      ).findByIdForLearner({ learnerUserId, credentialId: resourceId });
      if (credential)
        data = { title: credential.displayTitle, status: credential.status };
    }
  }
  if (category === "E" && item?.id === resourceId)
    data = {
      caseId: item.id,
      status: item.status,
      categories: item.categories,
    };
  if (!data) return deny();
  await runtime.recordAudit({
    actorId: actorUserId,
    actorKind: "user",
    action: "privileged_access.viewed",
    resourceType: emergency
      ? "emergency_access_grant"
      : "privileged_access_grant",
    resourceId: grant.id,
    outcome: "success",
    reason:
      "Protected resource view evaluated against the current grant and case.",
  });
  return JSON.stringify(data, null, 2);
}
