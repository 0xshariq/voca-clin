"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  createCohortMembership,
  membershipHasPermission,
} from "@/server/modules/organizations";

export async function manageCohortMembershipAction(
  formData: FormData,
): Promise<never> {
  const organizationId = formData.get("organizationId");
  const cohortId = formData.get("cohortId");
  const userId = formData.get("userId");
  const operation = formData.get("operation");
  const validOrganizationId =
    typeof organizationId === "string" &&
    organizationId.trim().length > 0 &&
    organizationId.trim().length <= 80
      ? organizationId.trim()
      : null;
  if (
    [organizationId, cohortId, userId].some(
      (value) => typeof value !== "string" || !value.trim(),
    ) ||
    (operation !== "add" && operation !== "remove")
  )
    redirect(
      validOrganizationId
        ? `/institution/cohorts?organizationId=${encodeURIComponent(validOrganizationId)}&error=invalid`
        : "/institution/cohorts?error=invalid",
    );
  const orgId = organizationId as string;
  const cohort = cohortId as string;
  const user = userId as string;
  const location = `/institution/cohorts?organizationId=${encodeURIComponent(orgId)}`;
  const sessionUser = await currentUser();
  if (!sessionUser)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId: orgId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(membership, orgId, "cohorts:manage")
  )
    redirect("/institution?error=forbidden");
  const cohortExists = await runtime.cohorts.findByIdForTenant({
    organizationId: orgId,
    cohortId: cohort,
  });
  if (!cohortExists) redirect(`${location}&error=not-found`);
  if (operation === "add") {
    const learner = await runtime.memberships.findActiveInOrganization({
      organizationId: orgId,
      userId: user,
    });
    if (!learner || !learner.roles.includes("learner"))
      redirect(`${location}&error=invalid-learner`);
  }
  let removed: boolean | null = null;
  try {
    if (operation === "add") {
      await runtime.cohortMemberships.add(
        createCohortMembership({
          id: runtime.newId(),
          organizationId: orgId,
          cohortId: cohort,
          userId: user,
          at: new Date(),
        }),
      );
    } else {
      removed = await runtime.cohortMemberships.remove({
        organizationId: orgId,
        cohortId: cohort,
        userId: user,
        at: new Date(),
      });
    }
  } catch {
    redirect(`${location}&error=cohort-member`);
  }
  if (operation === "remove" && !removed)
    redirect(`${location}&error=no-longer-enrolled`);
  try {
    await runtime.reconcileLearnerParticipation({
      organizationId: orgId,
      learnerUserId: user,
      actorUserId: actor.userId,
      at: new Date(),
      reason:
        operation === "add"
          ? "Learner joined an assignment-targeted cohort"
          : "Learner left assignment-targeted cohort",
    });
  } catch {
    // Provisioning is idempotent and is reconciled by the next assignment or membership change.
  }
  try {
    await runtime.audit.record({
      actorUserId: actor.userId,
      organizationId: orgId,
      action:
        operation === "add"
          ? "organization.cohort.member_added"
          : "organization.cohort.member_removed",
      resourceType: "organization-cohort",
      resourceId: cohort,
      outcome: "success",
      reason: `${operation === "add" ? "Added" : "Removed"} learner=${user}`,
    });
  } catch {
    // Membership change remains completed when audit storage is unavailable.
  }
  revalidatePath("/institution/cohorts");
  revalidatePath("/institution/reports");
  redirect(`${location}&updated=1`);
}
