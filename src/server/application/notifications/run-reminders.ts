import "server-only";
import {
  institutionParticipationStore,
  listAttemptsForLearner,
} from "../../modules/examinations";
import { LearningEnrolmentMongoRepository } from "../../modules/learning";
import { listTargetedLearnerUserIds } from "../../modules/organizations";
import { authorizePrivilegedLearnerDataAccess } from "../../modules/platform-operations";
import { getOrganizationsRuntime } from "../composition/organizations";
import { getPlatformOperationsRuntime } from "../composition/platform-operations";
import { deliverNoticeEmail } from "./email";
import { NotificationStore } from "./notification-store";
import { assignmentReminder, privilegedReminder } from "./reminders";

export async function evaluateGrantReminders(grantId: string) {
  const runtime = await getPlatformOperationsRuntime();
  const store = new NotificationStore(runtime.database);
  const grant = await runtime.privilegedAccess.findGrantById(grantId);
  if (!grant) throw new Error("Grant unavailable.");
  {
    const at = new Date();
    const decision = await authorizePrivilegedLearnerDataAccess(
      {
        grantId,
        actorUserId: grant.recipientUserId,
        target: grant.target,
        category: grant.category,
        operation: "view",
        at,
      },
      runtime.privilegedDeps,
    );
    const active =
      (await runtime.identity.unitOfWork.findUser(grant.recipientUserId))
        ?.status === "active";
    const current = privilegedReminder({
      grant,
      at,
      activeStaff: active && decision.allowed,
      caseStatus: grant.caseId && decision.allowed ? "open" : null,
    });
    await store.reconcile(
      grant.recipientUserId,
      "access-expiring",
      grant.id,
      current,
    );
    if (current) await deliverNoticeEmail(current);
  }
}

export async function evaluateAssignmentReminders(
  organizationId: string,
  assignmentId: string,
) {
  const runtime = await getOrganizationsRuntime();
  const store = new NotificationStore(runtime.database);
  const assignment = await runtime.assignments.findByIdForTenant({
    organizationId,
    assignmentId,
  });
  const organization = await runtime.organizations.findByIdForTenant({
    organizationId,
  });
  if (
    !assignment ||
    organization?.status !== "active" ||
    assignment.status !== "published"
  ) {
    await store.invalidateAssignment(assignmentId);
    return;
  }
  const targets = await listTargetedLearnerUserIds(
    assignment,
    runtime.participation,
  );
  await store.invalidateAssignment(assignmentId, targets);
  const eligibility =
    assignment.resource.module === "examinations"
      ? await institutionParticipationStore(
          runtime.database,
        ).listForOrganization({ organizationId })
      : [];
  const enrolments = new LearningEnrolmentMongoRepository(runtime.database);
  for (const learnerUserId of targets) {
    const cohortIdsForLearner =
      await runtime.cohortMemberships.listCohortsForUser({
        organizationId,
        userId: learnerUserId,
      });
    const at = new Date();
    let completed = false;
    let accessible = false;
    if (assignment.resource.module === "curriculum") {
      const record = (await enrolments.listForLearner(learnerUserId)).find(
        (e) =>
          e.context.kind === "institutional" &&
          e.context.organizationId === organizationId &&
          e.context.assignmentId === assignmentId,
      );
      completed = record?.status === "completed";
      accessible = record?.status === "active";
    } else {
      accessible = eligibility.some(
        (e) =>
          e.learner === learnerUserId &&
          e.assignmentId === assignmentId &&
          !e.revokedAt &&
          e.startsAt <= at &&
          (!e.endsAt || at < e.endsAt),
      );
      completed = (
        await listAttemptsForLearner(runtime.database, learnerUserId)
      ).some(
        (a) => a.assignmentId === assignmentId && a.status === "submitted",
      );
    }
    const resolved = await runtime.resolveAssignmentAccess({
      organizationId,
      assignmentId,
      learnerUserId,
      at,
      startedBeforeDeadline: false,
    });
    const current = assignmentReminder({
      assignment,
      learnerUserId,
      cohortIdsForLearner,
      accessible: accessible && resolved.access.allowed,
      completed,
      at,
      deadlineSetAt: assignment.deadlineSetAt ?? assignment.updatedAt,
    });
    await store.reconcile(
      learnerUserId,
      "assignment-due",
      assignmentId,
      current,
    );
    if (current) await deliverNoticeEmail(current);
  }
}
