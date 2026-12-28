"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { DeadlineDateFormatError } from "@/server/modules/organizations";
import { createAssignmentSchema } from "@/shared/contracts/organizations/create-assignment";
import { notifyAssignment } from "../../application/notifications/events";
import { evaluateAssignmentReminders } from "../../application/notifications/run-reminders";
import {
  parseDateOnlyField,
  parseOptionalAttemptLimit,
  parseResourceSelection,
  resolveAssignmentDates,
} from "./assignment-input";

async function requireActorAndMembership(
  organizationId: string,
  location: string,
) {
  const user = await currentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect(`/sign-in?redirect_url=${encodeURIComponent(location)}`);
  const runtime = await getOrganizationsRuntime();
  const membership = await runtime.memberships.findActiveInOrganization({
    organizationId,
    userId: actor.userId,
  });
  if (!membership) redirect("/institution?error=forbidden");
  return { actor, membership, runtime };
}

function stringField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function publishOrganizationAssignmentAction(
  formData: FormData,
): Promise<never> {
  const organizationId = stringField(formData, "organizationId").trim();
  const assignmentId = stringField(formData, "assignmentId").trim();
  if (!organizationId || !assignmentId)
    redirect("/institution/assignments?error=invalid");
  const location = `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`;
  const { actor, membership, runtime } = await requireActorAndMembership(
    organizationId,
    location,
  );
  const result = await runtime.publishAssignment({
    organizationId,
    assignmentId,
    actorUserId: actor.userId,
    actor: membership,
  });
  if (!result.ok) redirect(`${location}&error=${result.error}`);
  revalidatePath("/institution/assignments");
  revalidatePath("/institution/reports");
  if (result.changed)
    await notifyAssignment(result.assignment, "assignment-published");
  redirect(`${location}&published=1`);
}

export async function cancelOrganizationAssignmentAction(
  formData: FormData,
): Promise<never> {
  const organizationId = stringField(formData, "organizationId").trim();
  const assignmentId = stringField(formData, "assignmentId").trim();
  if (!organizationId || !assignmentId)
    redirect("/institution/assignments?error=invalid");
  const location = `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`;
  const { actor, membership, runtime } = await requireActorAndMembership(
    organizationId,
    location,
  );
  const result = await runtime.cancelAssignment({
    organizationId,
    assignmentId,
    actorUserId: actor.userId,
    actor: membership,
  });
  if (!result.ok) redirect(`${location}&error=${result.error}`);
  revalidatePath("/institution/assignments");
  revalidatePath("/institution/reports");
  await evaluateAssignmentReminders(organizationId, assignmentId);
  redirect(`${location}&cancelled=1`);
}

export async function updatePublishedAssignmentAction(
  formData: FormData,
): Promise<never> {
  const organizationId = stringField(formData, "organizationId").trim();
  const assignmentId = stringField(formData, "assignmentId").trim();
  if (!organizationId || !assignmentId)
    redirect("/institution/assignments?error=invalid");
  const location = `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`;
  const { actor, membership, runtime } = await requireActorAndMembership(
    organizationId,
    location,
  );
  const expectedRevision = Number(stringField(formData, "expectedRevision"));
  const attemptLimit = parseOptionalAttemptLimit(formData.get("attemptLimit"));
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0 ||
    attemptLimit === "invalid"
  ) {
    redirect(`${location}&error=invalid`);
  }
  let dates: Readonly<{ availableFrom: Date | null; dueAt: Date | null }>;
  try {
    dates = resolveAssignmentDates({
      availableFromDate: parseDateOnlyField(formData.get("availableFromDate")),
      dueAtDate: parseDateOnlyField(formData.get("dueAtDate")),
    });
  } catch (error) {
    if (error instanceof DeadlineDateFormatError) {
      redirect(`${location}&error=invalid-dates`);
    }
    throw error;
  }
  const resourceModule = stringField(formData, "resourceModule");
  const result = await runtime.editPublishedAssignment({
    organizationId,
    assignmentId,
    expectedRevision,
    actorUserId: actor.userId,
    actor: membership,
    edit: {
      title: stringField(formData, "title").trim(),
      description: stringField(formData, "description"),
      cohortIds: formData.getAll("cohortIds").map(String),
      availableFrom: dates.availableFrom,
      dueAt: dates.dueAt,
      attemptLimit: resourceModule === "examinations" ? attemptLimit : null,
    },
  });
  if (!result.ok) redirect(`${location}&error=${result.error}`);
  revalidatePath("/institution/assignments");
  revalidatePath("/institution/reports");
  if (result.changed)
    await notifyAssignment(result.assignment, "assignment-updated");
  redirect(`${location}&updated=1`);
}

export async function updateDraftAssignmentAction(
  formData: FormData,
): Promise<never> {
  const organizationId = stringField(formData, "organizationId").trim();
  const assignmentId = stringField(formData, "assignmentId").trim();
  if (!organizationId || !assignmentId)
    redirect("/institution/assignments?error=invalid");
  const location = `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`;
  const { actor, membership, runtime } = await requireActorAndMembership(
    organizationId,
    location,
  );
  const expectedRevision = Number(stringField(formData, "expectedRevision"));
  const attemptLimit = parseOptionalAttemptLimit(formData.get("attemptLimit"));
  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0 ||
    attemptLimit === "invalid"
  ) {
    redirect(`${location}&error=invalid`);
  }
  const selected = parseResourceSelection(formData.get("resourceKey"));
  const parsed = createAssignmentSchema.safeParse({
    organizationId,
    title: stringField(formData, "title"),
    description: stringField(formData, "description"),
    module: selected?.module ?? formData.get("module"),
    resourceId: selected?.resourceId ?? formData.get("resourceId"),
    versionId: selected?.versionId ?? formData.get("versionId"),
    owner: selected?.owner ?? formData.get("owner"),
    ownerId:
      (selected?.owner ?? formData.get("owner")) === "platform"
        ? ""
        : (selected?.ownerId ?? stringField(formData, "ownerId") ?? "") ||
          organizationId,
    cohortIds: formData.getAll("cohortIds"),
    learnerUserIds: formData.getAll("learnerUserIds"),
    availableFromDate: parseDateOnlyField(formData.get("availableFromDate")),
    dueAtDate: parseDateOnlyField(formData.get("dueAtDate")),
    attemptLimit,
  });
  if (!parsed.success) redirect(`${location}&error=invalid`);
  let dates: Readonly<{ availableFrom: Date | null; dueAt: Date | null }>;
  try {
    dates = resolveAssignmentDates({
      availableFromDate: parsed.data.availableFromDate,
      dueAtDate: parsed.data.dueAtDate,
    });
  } catch (error) {
    if (error instanceof DeadlineDateFormatError) {
      redirect(`${location}&error=invalid-dates`);
    }
    throw error;
  }
  const result = await runtime.updateDraftAssignment({
    organizationId,
    assignmentId,
    expectedRevision,
    actorUserId: actor.userId,
    actor: membership,
    draft: {
      title: parsed.data.title,
      description: parsed.data.description,
      resource: {
        module: parsed.data.module,
        resourceId: parsed.data.resourceId,
        versionId: parsed.data.versionId,
        owner: parsed.data.owner,
        ownerId:
          parsed.data.owner === "organization"
            ? (parsed.data.ownerId ?? organizationId)
            : null,
      },
      cohortIds: parsed.data.cohortIds,
      learnerUserIds: parsed.data.learnerUserIds,
      availableFrom: dates.availableFrom,
      dueAt: dates.dueAt,
      attemptLimit: parsed.data.attemptLimit,
    },
  });
  if (!result.ok) redirect(`${location}&error=${result.error}`);
  revalidatePath("/institution/assignments");
  redirect(`${location}&updated=1`);
}
