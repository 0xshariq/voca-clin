import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LearnerDashboardScreen } from "@/features/dashboard/components/learner-dashboard-screen";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { getCredentialsRuntime } from "@/server/application/composition/credentials";
import { getLearnerProfileGoalsRuntime } from "@/server/application/composition/learner-profile-goals";
import { getLearningDeliveryRuntime } from "@/server/application/composition/learning-delivery";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { listLearningGoalsForLearner } from "@/server/modules/learner-profile-goals";

export const metadata: Metadata = {
  title: "Dashboard | VocaClin",
  description: "Your learning goals, recorded activity and recent progress.",
};

export const instant = false;

export default async function LearnerDashboardPage() {
  await connection();
  const learner = await getCurrentLearner();
  if (!learner) redirect("/sign-in?redirect_url=%2Flearn");

  const [learningRuntime, goalsRuntime, credentialsRuntime] = await Promise.all(
    [
      getLearningDeliveryRuntime(),
      getLearnerProfileGoalsRuntime(),
      getCredentialsRuntime(),
    ],
  );
  const learnerUserId = learner.actor.userId;
  const [
    goals,
    summary,
    activeEnrolments,
    hasPersonalLearningAccess,
    credentials,
    eligibilities,
  ] = await Promise.all([
    listLearningGoalsForLearner(
      { learnerUserId, includeArchived: false },
      { goals: goalsRuntime.goals },
    ),
    learningRuntime.getLearnerSummary({ learnerUserId }),
    learningRuntime.listActivePersonalEnrolments(learnerUserId),
    learningRuntime.hasPersonalLearningAccess(learnerUserId),
    credentialsRuntime.listLearnerCredentials(learnerUserId),
    credentialsRuntime.listEligibilities(learnerUserId),
  ]);

  const [organizationsRuntime, allEnrolments] = await Promise.all([
    getOrganizationsRuntime(),
    learningRuntime.listLearnerEnrolments(learnerUserId),
  ]);
  const now = new Date();
  const institutionalAssignments = (
    await Promise.all(
      allEnrolments
        .filter(
          (enrolment) =>
            enrolment.context.kind === "institutional" &&
            enrolment.status === "active",
        )
        .map(async (enrolment) => {
          if (enrolment.context.kind !== "institutional") {
            return null;
          }
          const assignmentId = enrolment.context.assignmentId;
          const organizationId = enrolment.context.organizationId;
          const [assignment, organization, progress] = await Promise.all([
            assignmentId
              ? organizationsRuntime.assignments.findByIdForTenant({
                  organizationId,
                  assignmentId,
                })
              : Promise.resolve(null),
            organizationsRuntime.organizations.findByIdForTenant({
              organizationId,
            }),
            learningRuntime.describeEnrolmentProgress({
              learnerUserId,
              enrolment,
            }),
          ]);
          if (!assignment || assignment.status !== "published") return null;
          return {
            enrolmentId: enrolment.id,
            curriculumId: enrolment.curriculumId,
            curriculumVersion: enrolment.curriculumVersion,
            curriculumTitle: progress.curriculumTitle,
            organizationName: organization?.name ?? "Institution",
            assignmentTitle: assignment.title,
            dueAt: assignment.dueAt,
            pastDue:
              assignment.dueAt !== null &&
              now.getTime() > assignment.dueAt.getTime(),
          };
        }),
    )
  ).filter((item) => item !== null);

  return (
    <LearnerDashboardScreen
      activeEnrolments={activeEnrolments}
      institutionalAssignments={institutionalAssignments}
      credentials={{
        activeRecordCount: credentials.filter(
          (credential) => credential.status === "active",
        ).length,
        readyToRecordCount: eligibilities.filter(
          (eligibility) => eligibility.reason === "eligible",
        ).length,
      }}
      firstName={learner.user.firstName?.trim() || null}
      goals={goals
        .filter((goal) => goal.status === "active" || goal.status === "paused")
        .slice(0, 3)
        .map((goal) => ({ id: goal.id, title: goal.title }))}
      hasPersonalLearningAccess={hasPersonalLearningAccess}
      summary={{
        totalCompletedActivities: summary.totalCompletedActivities,
        readingParticipationCount: summary.readingParticipationCount,
        days: summary.days,
        recent: summary.recent,
      }}
    />
  );
}
