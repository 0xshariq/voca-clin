import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import {
  membershipHasPermission,
  type OrganizationAssignment,
} from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Cohort overview | VocaClin Institution",
  description: "Review cohort membership and assignments targeting a cohort.",
};
export const instant = false;

const statusLabel: Record<OrganizationAssignment["status"], string> = {
  draft: "Draft",
  published: "Published",
  cancelled: "Cancelled",
};

export default async function CohortOverviewPage({
  params,
  searchParams,
}: PageProps<"/institution/cohorts/[cohortId]">) {
  const { cohortId } = await params;
  const query = await searchParams;
  const { membership, organization, organizationId, runtime } =
    await loadInstitutionMembership({
      organizationId: query.organizationId,
      path: `/institution/cohorts/${cohortId}`,
    });
  if (!membershipHasPermission(membership, organizationId, "cohorts:read"))
    redirect("/institution?error=forbidden");
  const cohort = await runtime.cohorts.findByIdForTenant({
    organizationId,
    cohortId,
  });
  if (!cohort) notFound();
  const [learners, assignments, activeMemberIds] = await Promise.all([
    runtime.cohortMemberships.listUsers({ organizationId, cohortId }),
    runtime.assignments.listForTenant({ organizationId }),
    runtime.memberships
      .listForOrganization({ organizationId })
      .then(
        (members) =>
          new Set(
            members
              .filter((member) => member.roles.includes("learner"))
              .map((member) => member.userId),
          ),
      ),
  ]);
  const acceptedLearners = learners.filter((userId) =>
    activeMemberIds.has(userId),
  );
  const targetedAssignments = assignments.filter((assignment) =>
    assignment.cohortIds.includes(cohortId),
  );
  const canViewReports = membershipHasPermission(
    membership,
    organizationId,
    "reports:view",
  );
  const organizationQuery = `organizationId=${encodeURIComponent(organizationId)}`;
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Cohorts",
  });
  return (
    <InstitutionShell activeLabel="Cohorts" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href={`/institution/cohorts?${organizationQuery}`}
        >
          Cohorts
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title={cohort.name}
          description={cohort.description ?? "No description provided."}
          action={
            canViewReports ? (
              <Link
                className={buttonVariants()}
                href={`/institution/reports?${organizationQuery}&cohortId=${encodeURIComponent(cohortId)}`}
              >
                View cohort report
              </Link>
            ) : undefined
          }
        />
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>
                Accepted members ({acceptedLearners.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm leading-relaxed">
              {acceptedLearners.length ? (
                <ul className="flex list-none flex-wrap gap-2 p-0">
                  {acceptedLearners.map((userId) => (
                    <li
                      key={userId}
                      className="rounded-md bg-muted px-2 py-1 text-xs text-foreground"
                    >
                      Learner {userId.slice(-6)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  No accepted learner members are in this cohort yet. Add
                  learners from the Cohorts screen.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Members removed from the organization or the cohort disappear
                from active cohort counts immediately.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                Assignments targeting this cohort ({targetedAssignments.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm leading-relaxed">
              {targetedAssignments.length ? (
                <ul className="list-none divide-y divide-border p-0">
                  {targetedAssignments.map((assignment) => (
                    <li
                      key={assignment.id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div>
                        <p className="font-medium text-foreground">
                          {assignment.title || "Untitled assignment"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {assignment.resource.module === "curriculum"
                            ? "Course"
                            : "Examination"}{" "}
                          · version {assignment.resource.versionId}
                        </p>
                      </div>
                      <Badge
                        tone={
                          assignment.status === "published"
                            ? "success"
                            : assignment.status === "cancelled"
                              ? "critical"
                              : "neutral"
                        }
                      >
                        {statusLabel[assignment.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  No assignments target this cohort yet.
                </p>
              )}
              {membershipHasPermission(
                membership,
                organizationId,
                "assignments:read",
              ) ? (
                <Link
                  className="text-sm font-medium text-primary hover:underline"
                  href={`/institution/assignments?${organizationQuery}`}
                >
                  Manage assignments
                </Link>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </main>
    </InstitutionShell>
  );
}
