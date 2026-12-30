import { currentUser } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { getIdentityAccessRuntime } from "@/server/application/composition/identity-access";
import { institutionApplications } from "@/server/application/composition/institution-applications";
import { getOrganizationsRuntime } from "@/server/application/composition/organizations";
import { resolveAuthenticatedActor } from "@/server/modules/identity-access";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Organizations | VocaClin",
  description: "Choose an organization workspace in VocaClin.",
};

export default function InstitutionHomePage({
  searchParams,
}: PageProps<"/institution">) {
  return (
    <InstitutionShell
      activeLabel="Organizations"
      navigation={[
        { href: "/institution", label: "Organizations", active: true },
        {
          href: "/institution/organizations/new",
          label: "Apply for a workspace",
        },
      ]}
    >
      <main
        className="site-container flex flex-col gap-8 py-10 md:py-14"
        id="main-content"
        tabIndex={-1}
      >
        <PageHeading
          eyebrow="Institution"
          title="Your organizations"
          description="Choose a workspace you belong to, or set up a new organization."
          action={
            <Link
              className="button button-primary"
              href="/institution/organizations/new"
            >
              Apply for a workspace
            </Link>
          }
        />
        <Suspense
          fallback={
            <section
              aria-busy="true"
              aria-label="Loading organizations"
              className="rounded-2xl border border-border bg-card p-6"
            >
              <output className="text-sm text-muted-foreground">
                Loading your organizations…
              </output>
            </section>
          }
        >
          <InstitutionWorkspaceList searchParams={searchParams} />
        </Suspense>
      </main>
    </InstitutionShell>
  );
}

async function InstitutionWorkspaceList({
  searchParams,
}: {
  searchParams: PageProps<"/institution">["searchParams"];
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in?redirect_url=%2Finstitution");
  const actor = await resolveAuthenticatedActor(
    await getIdentityAccessRuntime(),
  );
  if (!actor) redirect("/sign-in?redirect_url=%2Finstitution");

  const runtime = await getOrganizationsRuntime();
  const memberships = await runtime.memberships.listForUser({
    userId: actor.userId,
  });
  const organizations = await Promise.all(
    memberships.map(async (membership) => ({
      membership,
      organization: await runtime.organizations.findByIdForTenant({
        organizationId: membership.organizationId,
      }),
    })),
  );
  const applications = await (await institutionApplications())
    .find({ applicant: actor.userId })
    .sort({ updatedAt: -1 })
    .toArray();
  const activeOrganizations = organizations.filter(
    ({ organization }) => organization?.status === "active",
  );
  const params = await searchParams;

  return (
    <>
      {params.created === "1" ? (
        <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
          Organization created. It is not verified or endorsed by VocaClin.
        </output>
      ) : null}
      {params.joined === "1" ? (
        <output className="rounded-lg border border-success/30 bg-soft-teal px-4 py-3 text-sm text-foreground">
          You joined the organization.
        </output>
      ) : null}
      {applications.map((item) => (
        <Link
          key={item._id}
          className="block text-primary"
          href={"/institution/organizations/application/" + item._id}
        >
          {item.values.name || "Institution application"} · {item.status}
        </Link>
      ))}
      {activeOrganizations.length ? (
        <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
          {activeOrganizations.map(({ membership, organization }) =>
            organization ? (
              <li
                key={organization.id}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading text-xl text-foreground">
                      {organization.name}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      Your role: {membership.roles.join(", ")}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Registration only · verification not performed
                    </p>
                  </div>
                  <nav
                    aria-label={`${organization.name} workspace`}
                    className="flex flex-wrap gap-2"
                  >
                    <Link
                      className="button button-secondary"
                      href={`/institution/settings?organizationId=${organization.id}`}
                    >
                      Settings
                    </Link>
                    <Link
                      className="button button-secondary"
                      href={`/institution/support?organizationId=${organization.id}`}
                    >
                      Support
                    </Link>
                    {membershipHasPermission(
                      membership,
                      organization.id,
                      "members:read",
                    ) ? (
                      <Link
                        className="button button-secondary"
                        href={`/institution/members?organizationId=${organization.id}`}
                      >
                        Members
                      </Link>
                    ) : null}
                    {membershipHasPermission(
                      membership,
                      organization.id,
                      "cohorts:read",
                    ) ? (
                      <Link
                        className="button button-secondary"
                        href={`/institution/cohorts?organizationId=${organization.id}`}
                      >
                        Cohorts
                      </Link>
                    ) : null}
                    {membershipHasPermission(
                      membership,
                      organization.id,
                      "assignments:read",
                    ) ? (
                      <Link
                        className="button button-secondary"
                        href={`/institution/assignments?organizationId=${organization.id}`}
                      >
                        Assignments
                      </Link>
                    ) : null}
                  </nav>
                </div>
              </li>
            ) : null,
          )}
        </ul>
      ) : (
        <section className="max-w-2xl rounded-2xl border border-border bg-card p-6 md:p-8">
          <h2 className="font-heading text-xl text-foreground">
            No active organization workspaces
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Apply for pilot participation to begin managing organization
            membership. Verification, payments, and email delivery are not part
            of this setup.
          </p>
          <Link
            className="button button-primary mt-5"
            href="/institution/organizations/new"
          >
            Apply for a workspace
          </Link>
        </section>
      )}
    </>
  );
}
