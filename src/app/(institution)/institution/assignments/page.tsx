import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { createAssignmentAction } from "@/server/actions/organizations/create-assignment";
import { cancelOrganizationAssignmentAction } from "@/server/actions/organizations/manage-assignment";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Assignments | VocaClin Institution",
  description:
    "Assign versioned platform or organization resources to institution cohorts.",
};
export const instant = false;

export default async function AssignmentsPage({
  searchParams,
}: PageProps<"/institution/assignments">) {
  const params = await searchParams;
  const organizationId = Array.isArray(params.organizationId)
    ? params.organizationId[0]
    : params.organizationId;
  const returnPath = organizationId
    ? `/institution/assignments?organizationId=${encodeURIComponent(organizationId)}`
    : "/institution/assignments";
  const user = await currentUser();
  if (!user)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`);
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor)
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnPath)}`);
  if (!organizationId) redirect("/institution");
  const runtime = await getOrganizationsRuntime();
  const [organization, membership] = await Promise.all([
    runtime.organizations.findByIdForTenant({ organizationId }),
    runtime.memberships.findActiveInOrganization({
      organizationId,
      userId: actor.userId,
    }),
  ]);
  if (
    !organization ||
    !membership ||
    !membershipHasPermission(membership, organizationId, "assignments:read")
  )
    redirect("/institution");
  const canManage = membershipHasPermission(
    membership,
    organizationId,
    "assignments:manage",
  );
  const [assignments, cohorts] = await Promise.all([
    runtime.assignments.listForTenant({ organizationId }),
    runtime.cohorts.listForTenant({ organizationId }),
  ]);
  const organizationQuery = `organizationId=${encodeURIComponent(organizationId)}`;
  const navigation = [
    { href: "/institution", label: "Organizations" },
    ...(membershipHasPermission(membership, organizationId, "members:read")
      ? [
          {
            href: `/institution/members?${organizationQuery}`,
            label: "Members",
          },
        ]
      : []),
    ...(membershipHasPermission(membership, organizationId, "cohorts:read")
      ? [
          {
            href: `/institution/cohorts?${organizationQuery}`,
            label: "Cohorts",
          },
        ]
      : []),
    {
      href: `/institution/assignments?${organizationQuery}`,
      label: "Assignments",
      active: true,
    },
  ];
  return (
    <InstitutionShell activeLabel="Assignments" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href="/institution"
        >
          All organizations
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title="Assignments"
          description="Assign versioned lessons, activities, and examinations to cohorts."
        />
        {params.created === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Assignment created and linked to its source version.
          </output>
        ) : null}
        {params.cancelled === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Assignment cancelled.
          </output>
        ) : null}
        {params.error ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {params.error === "recipients"
              ? "Choose at least one cohort or individual learner."
              : params.error === "cancel-failed"
                ? "The cancellation outcome is unknown. Check the assignment status before retrying."
                : params.error === "not-active"
                  ? "This assignment may no longer be active."
                  : "The assignment could not be saved. Verify the resource reference and cohort selection."}
          </output>
        ) : null}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.8fr)]">
          <section
            aria-label="Organization assignments"
            className="overflow-hidden rounded-2xl border border-border bg-card"
          >
            <div className="grid grid-cols-[1fr_auto] gap-4 bg-muted px-5 py-3 text-xs font-semibold text-muted-foreground">
              <span>Resource reference</span>
              <span>Status</span>
            </div>
            {assignments.length ? (
              <ul className="list-none divide-y divide-border p-0">
                {assignments.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="flex flex-col gap-2 px-5 py-4 md:flex-row md:items-start md:justify-between"
                  >
                    <div>
                      <h2 className="font-medium text-foreground">
                        {assignment.resource.module === "curriculum"
                          ? "Curriculum"
                          : "Examination"}{" "}
                        · {assignment.resource.resourceId}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Version {assignment.resource.versionId} ·{" "}
                        {assignment.resource.owner === "platform"
                          ? "Platform-owned"
                          : "Organization-owned"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {assignment.cohortIds.length} cohorts ·{" "}
                        {assignment.learnerUserIds.length} individual learners
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-muted px-3 py-1 text-xs capitalize text-foreground">
                        {assignment.status}
                      </span>
                      {canManage && assignment.status === "active" ? (
                        <form action={cancelOrganizationAssignmentAction}>
                          <input
                            type="hidden"
                            name="organizationId"
                            value={organizationId}
                          />
                          <input
                            type="hidden"
                            name="assignmentId"
                            value={assignment.id}
                          />
                          <Button
                            className="h-auto min-h-0 px-1 py-1 text-sm"
                            size="sm"
                            type="submit"
                            variant="destructive"
                          >
                            Cancel assignment
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-8 text-center">
                <h2 className="font-heading text-lg text-foreground">
                  No assignments yet
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Create a versioned resource assignment for this organization.
                </p>
              </div>
            )}
          </section>
          {canManage ? (
            <section
              className="rounded-2xl border border-border bg-card p-5 md:p-6"
              aria-labelledby="new-assignment-title"
            >
              <h2
                id="new-assignment-title"
                className="font-heading text-xl text-foreground"
              >
                New assignment
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Keep the resource owner and version reference intact.
              </p>
              <form
                action={createAssignmentAction}
                className="mt-4 flex flex-col gap-4"
              >
                <input
                  type="hidden"
                  name="organizationId"
                  value={organizationId}
                />
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="resource-module"
                >
                  Resource type
                  <select
                    id="resource-module"
                    name="module"
                    className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                  >
                    <option value="curriculum">Curriculum</option>
                    <option value="examinations">Examination</option>
                  </select>
                </label>
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="resource-id"
                >
                  Resource ID
                  <Input
                    id="resource-id"
                    name="resourceId"
                    required
                    maxLength={120}
                  />
                </label>
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="resource-version"
                >
                  Version ID
                  <Input
                    id="resource-version"
                    name="versionId"
                    required
                    maxLength={120}
                  />
                </label>
                <label
                  className="flex flex-col gap-2 text-sm font-medium text-foreground"
                  htmlFor="resource-owner"
                >
                  Resource owner
                  <select
                    id="resource-owner"
                    name="owner"
                    className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                  >
                    <option value="platform">VocaClin platform</option>
                    <option value="organization">This organization</option>
                  </select>
                </label>
                <input type="hidden" name="ownerId" value={organizationId} />
                {cohorts.length ? (
                  <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
                    <legend className="px-1 text-sm font-medium text-foreground">
                      Assign to cohorts
                    </legend>
                    {cohorts
                      .filter((cohort) => cohort.status === "active")
                      .map((cohort) => (
                        <label
                          key={cohort.id}
                          className="flex items-center gap-2 text-sm text-foreground"
                        >
                          <input
                            type="checkbox"
                            name="cohortIds"
                            value={cohort.id}
                          />
                          {cohort.name}
                        </label>
                      ))}
                  </fieldset>
                ) : (
                  <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                    Create a cohort before assigning cohort work.
                  </p>
                )}
                <Button
                  className="w-full"
                  type="submit"
                  disabled={
                    !cohorts.some((cohort) => cohort.status === "active")
                  }
                >
                  Create assignment
                </Button>
              </form>
            </section>
          ) : null}
        </div>
      </main>
    </InstitutionShell>
  );
}
