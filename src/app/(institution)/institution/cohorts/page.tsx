import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { Textarea } from "@/components/vocaclin/textarea";
import { createCohortAction } from "@/server/actions/organizations/manage-cohort";
import { manageCohortMembershipAction } from "@/server/actions/organizations/manage-cohort-membership";
import { updateCohortAction } from "@/server/actions/organizations/update-cohort";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Cohorts | VocaClin Institution",
  description: "Manage learner cohorts within your organization.",
};
export const instant = false;

export default async function CohortsPage({
  searchParams,
}: PageProps<"/institution/cohorts">) {
  const params = await searchParams;
  const organizationId = Array.isArray(params.organizationId)
    ? params.organizationId[0]
    : params.organizationId;
  const returnPath = organizationId
    ? `/institution/cohorts?organizationId=${encodeURIComponent(organizationId)}`
    : "/institution/cohorts";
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
    !membershipHasPermission(membership, organizationId, "cohorts:read")
  )
    redirect("/institution");
  const canManage = membershipHasPermission(
    membership,
    organizationId,
    "cohorts:manage",
  );
  const [cohorts, organizationMembers] = await Promise.all([
    runtime.cohorts.listForTenant({ organizationId }),
    canManage
      ? runtime.memberships.listForOrganization({ organizationId })
      : Promise.resolve([]),
  ]);
  const learners = organizationMembers.filter((member) =>
    member.roles.includes("learner"),
  );
  const learnerIdsByCohort = canManage
    ? await runtime.cohortMemberships.listUsersByCohort({
        organizationId,
        cohortIds: cohorts.map((cohort) => cohort.id),
      })
    : {};
  const learnerCountsByCohort = canManage
    ? null
    : await runtime.cohortMemberships.countUsersByCohort({
        organizationId,
        cohortIds: cohorts.map((cohort) => cohort.id),
      });
  const cohortCards = cohorts.map((cohort) => {
    const learnerIds = learnerIdsByCohort[cohort.id] ?? [];
    return {
      cohort,
      learnerIds,
      learnerCount: learnerCountsByCohort?.[cohort.id] ?? learnerIds.length,
    };
  });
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
    {
      href: `/institution/cohorts?${organizationQuery}`,
      label: "Cohorts",
      active: true,
    },
    ...(membershipHasPermission(membership, organizationId, "assignments:read")
      ? [
          {
            href: `/institution/assignments?${organizationQuery}`,
            label: "Assignments",
          },
        ]
      : []),
  ];
  return (
    <InstitutionShell activeLabel="Cohorts" navigation={navigation}>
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
          title="Cohorts"
          description="Group learners to assign activities and exams together."
        />
        {params.created === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Cohort created.
          </output>
        ) : null}
        {params.updated === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Cohort membership updated.
          </output>
        ) : null}
        {params.cohortUpdated === "1" ? (
          <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
            Cohort updated.
          </output>
        ) : null}
        {params.error ? (
          <output className="rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-foreground">
            {params.error === "no-longer-enrolled"
              ? "The learner is no longer enrolled in this cohort."
              : params.error === "update-failed"
                ? "The cohort could not be updated. Try again."
                : params.error === "duplicate-name"
                  ? "Choose a different cohort name; that name is already in use."
                  : params.error === "save"
                    ? "The cohort could not be created. Choose a different name if it already exists."
                    : "The cohort operation could not be completed. Check that the learner is an active member of this organization."}
          </output>
        ) : null}
        {canManage ? (
          <section
            className="rounded-2xl border border-border bg-card p-5 md:p-6"
            aria-labelledby="create-cohort-title"
          >
            <h2
              id="create-cohort-title"
              className="font-heading text-xl text-foreground"
            >
              Create cohort
            </h2>
            <form
              action={createCohortAction}
              className="mt-4 flex flex-col gap-4 md:max-w-2xl"
            >
              <input
                type="hidden"
                name="organizationId"
                value={organizationId}
              />
              <label
                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                htmlFor="cohort-name"
              >
                Cohort name
                <Input id="cohort-name" name="name" required maxLength={100} />
              </label>
              <label
                className="flex flex-col gap-2 text-sm font-medium text-foreground"
                htmlFor="cohort-description"
              >
                Description (optional)
                <Textarea
                  id="cohort-description"
                  name="description"
                  maxLength={1000}
                  rows={3}
                />
              </label>
              <Button className="self-start" type="submit">
                Create cohort
              </Button>
            </form>
          </section>
        ) : null}
        <section
          aria-label="Organization cohorts"
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {cohortCards.length ? (
            cohortCards.map(({ cohort, learnerCount, learnerIds }) => (
              <article
                key={cohort.id}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading text-lg text-foreground">
                      {cohort.name}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {cohort.description || "No description provided"}
                    </p>
                  </div>
                  <span className="rounded-full bg-soft-teal px-3 py-1 text-xs font-medium text-primary">
                    {cohort.status}
                  </span>
                </div>
                <p className="mt-5 text-sm text-muted-foreground">
                  {learnerCount} {learnerCount === 1 ? "learner" : "learners"}
                </p>
                {canManage ? (
                  <details className="mt-3 rounded-lg border border-border p-3">
                    <summary className="cursor-pointer text-sm font-medium text-primary">
                      Edit cohort
                    </summary>
                    <form
                      action={updateCohortAction}
                      className="mt-3 flex flex-col gap-3"
                    >
                      <input
                        type="hidden"
                        name="organizationId"
                        value={organizationId}
                      />
                      <input type="hidden" name="cohortId" value={cohort.id} />
                      <label
                        className="flex flex-col gap-2 text-sm font-medium text-foreground"
                        htmlFor={`cohort-edit-name-${cohort.id}`}
                      >
                        Name
                        <Input
                          id={`cohort-edit-name-${cohort.id}`}
                          name="name"
                          defaultValue={cohort.name}
                          required
                          maxLength={100}
                        />
                      </label>
                      <label
                        className="flex flex-col gap-2 text-sm font-medium text-foreground"
                        htmlFor={`cohort-edit-description-${cohort.id}`}
                      >
                        Description
                        <Textarea
                          id={`cohort-edit-description-${cohort.id}`}
                          name="description"
                          defaultValue={cohort.description ?? ""}
                          maxLength={1000}
                          rows={2}
                        />
                      </label>
                      <Button
                        className="self-start"
                        type="submit"
                        variant="outline"
                      >
                        Save changes
                      </Button>
                    </form>
                  </details>
                ) : null}
                {canManage ? (
                  <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
                    <form
                      action={manageCohortMembershipAction}
                      className="flex flex-col gap-2"
                    >
                      <input
                        type="hidden"
                        name="organizationId"
                        value={organizationId}
                      />
                      <input type="hidden" name="cohortId" value={cohort.id} />
                      <input type="hidden" name="operation" value="add" />
                      <label
                        className="flex flex-col gap-2 text-sm font-medium text-foreground"
                        htmlFor={`learner-${cohort.id}`}
                      >
                        Add learner
                        <select
                          id={`learner-${cohort.id}`}
                          name="userId"
                          required
                          className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                        >
                          <option value="">Choose an active learner</option>
                          {learners
                            .filter(
                              (learner) => !learnerIds.includes(learner.userId),
                            )
                            .map((learner) => (
                              <option
                                key={learner.userId}
                                value={learner.userId}
                              >
                                Learner {learner.userId}
                              </option>
                            ))}
                        </select>
                      </label>
                      <Button
                        className="self-start"
                        type="submit"
                        variant="outline"
                      >
                        Add to cohort
                      </Button>
                    </form>
                    {learnerIds.length ? (
                      <ul className="flex list-none flex-wrap gap-2 p-0">
                        {learnerIds.map((learnerId) => (
                          <li
                            key={learnerId}
                            className="flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-xs text-foreground"
                          >
                            Learner {learnerId}
                            <form action={manageCohortMembershipAction}>
                              <input
                                type="hidden"
                                name="organizationId"
                                value={organizationId}
                              />
                              <input
                                type="hidden"
                                name="cohortId"
                                value={cohort.id}
                              />
                              <input
                                type="hidden"
                                name="userId"
                                value={learnerId}
                              />
                              <input
                                type="hidden"
                                name="operation"
                                value="remove"
                              />
                              <Button
                                className="h-auto min-h-0 px-1 py-1 text-xs"
                                size="sm"
                                type="submit"
                                variant="ghost"
                              >
                                Remove
                              </Button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
                <time
                  className="mt-2 block text-xs text-muted-foreground"
                  dateTime={cohort.createdAt.toISOString()}
                >
                  Created{" "}
                  {new Intl.DateTimeFormat("en", {
                    dateStyle: "medium",
                  }).format(cohort.createdAt)}
                </time>
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center md:col-span-2 xl:col-span-3">
              <h2 className="font-heading text-lg text-foreground">
                No cohorts yet
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Create a cohort to group active organization learners.
              </p>
            </div>
          )}
        </section>
      </main>
    </InstitutionShell>
  );
}
