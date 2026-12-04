"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import {
  createOrganizationAssignment,
  membershipHasPermission,
} from "@/server/modules/organizations";
import { createAssignmentSchema } from "@/shared/contracts/organizations/create-assignment";

export async function createAssignmentAction(
  formData: FormData,
): Promise<never> {
  const rawOrganizationId = formData.get("organizationId");
  const organizationId =
    typeof rawOrganizationId === "string" &&
    rawOrganizationId.trim().length > 0 &&
    rawOrganizationId.trim().length <= 80
      ? rawOrganizationId.trim()
      : null;
  const parsed = createAssignmentSchema.safeParse({
    organizationId: rawOrganizationId,
    module: formData.get("module"),
    resourceId: formData.get("resourceId"),
    versionId: formData.get("versionId"),
    owner: formData.get("owner"),
    ownerId:
      formData.get("owner") === "platform"
        ? ""
        : (formData.get("ownerId") ?? ""),
    cohortIds: formData.getAll("cohortIds"),
    learnerUserIds: formData.getAll("learnerUserIds"),
  });
  if (!parsed.success) {
    const hasRecipients =
      formData.getAll("cohortIds").length > 0 ||
      formData.getAll("learnerUserIds").length > 0;
    const error = hasRecipients ? "invalid" : "recipients";
    redirect(
      organizationId
        ? `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}&error=${error}`
        : `/institution/assignments?error=${error}`,
    );
  }
  const location = organizationId
    ? `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`
    : "/institution/assignments";
  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId: parsed.data.organizationId,
    userId: actor.userId,
  });
  if (
    !membership ||
    !membershipHasPermission(
      membership,
      parsed.data.organizationId,
      "assignments:manage",
    )
  )
    redirect("/institution?error=forbidden");
  try {
    const assignment = createOrganizationAssignment({
      id: runtime.newId(),
      organizationId: parsed.data.organizationId,
      resource: {
        module: parsed.data.module,
        resourceId: parsed.data.resourceId,
        versionId: parsed.data.versionId,
        owner: parsed.data.owner,
        ownerId:
          parsed.data.owner === "organization"
            ? (parsed.data.ownerId ?? parsed.data.organizationId)
            : null,
      },
      cohortIds: parsed.data.cohortIds,
      learnerUserIds: parsed.data.learnerUserIds,
      createdByUserId: actor.userId,
      at: new Date(),
    });
    await runtime.assignments.create(assignment);
  } catch {
    redirect(
      `/institution/assignments?organizationId=${encodeURIComponent(parsed.data.organizationId)}&error=save`,
    );
  }
  revalidatePath("/institution/assignments");
  redirect(
    `/institution/assignments?organizationId=${encodeURIComponent(parsed.data.organizationId)}&created=1`,
  );
}
