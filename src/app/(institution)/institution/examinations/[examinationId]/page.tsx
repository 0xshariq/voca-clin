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
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Examination details | VocaClin Institution",
  description: "Review an organization examination and its version state.",
};
export const instant = false;

export default async function InstitutionExaminationPage({
  params,
  searchParams,
}: PageProps<"/institution/examinations/[examinationId]">) {
  const { examinationId } = await params;
  const queryParams = await searchParams;
  const { actor, membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: queryParams.organizationId,
      path: `/institution/examinations/${examinationId}`,
    });
  if (!membershipHasPermission(membership, organizationId, "examinations:read"))
    redirect("/institution?error=forbidden");
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: actor.userId,
  });
  const { repo, owner } = authoring.runtime();
  const exam = await repo.get(examinationId);
  if (!exam || exam.owner.kind !== "institution" || exam.owner.id !== owner.id)
    notFound();
  const activeVersion = exam.active
    ? await repo.version(exam.id, exam.active)
    : null;
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Examinations",
  });
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  const d = activeVersion?.definition ?? exam.draft;
  return (
    <InstitutionShell activeLabel="Examinations" navigation={navigation}>
      <main
        className="site-container flex flex-col gap-8 py-8 md:py-10"
        id="main-content"
        tabIndex={-1}
      >
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href={`/institution/examinations?${query}`}
        >
          Examinations
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title={exam.draft.title || "Untitled examination"}
          description="Organization-private examination. Published versions are immutable; historical attempts keep their original examination version."
          action={
            authoring.canAuthor && !exam.retired ? (
              <Link
                className={buttonVariants({ variant: "outline" })}
                href={`/institution/examinations/${exam.id}/edit?${query}`}
              >
                Edit draft
              </Link>
            ) : undefined
          }
        />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.6fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Examination</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm leading-relaxed">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={
                    exam.retired
                      ? "critical"
                      : exam.active
                        ? "success"
                        : "neutral"
                  }
                >
                  {exam.retired
                    ? "Retired"
                    : exam.active
                      ? "Published"
                      : "Draft"}
                </Badge>
                <span className="text-muted-foreground">
                  Revision {exam.revision}
                </span>
              </div>
              <p className="text-foreground">
                {d.description || "No description provided."}
              </p>
              <dl className="grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Purpose</dt>
                  <dd className="text-foreground">
                    {d.purpose.replaceAll("_", " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Duration</dt>
                  <dd className="text-foreground">
                    {d.settings.durationMinutes
                      ? `${d.settings.durationMinutes} minutes`
                      : "Untimed"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Attempt limit</dt>
                  <dd className="text-foreground">
                    {d.settings.attemptLimit ?? "Unlimited"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Question count</dt>
                  <dd className="text-foreground">
                    {d.sections.reduce(
                      (total, section) =>
                        total +
                        section.groups.reduce(
                          (count, group) => count + group.questions.length,
                          0,
                        ),
                      0,
                    )}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Version and delivery</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm leading-relaxed">
              <p className="text-muted-foreground">
                {activeVersion
                  ? `Published version ${activeVersion.version}. Assign this exact version to cohorts from Assignments.`
                  : "No published version yet. Publish the examination from the builder before assigning it."}
              </p>
              {activeVersion ? (
                <Link
                  className={buttonVariants({ variant: "outline" })}
                  href={`/institution/assignments?${query}`}
                >
                  Go to assignments
                </Link>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Platform publishing, marketplace distribution and
                cross-organization sharing are not available.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </InstitutionShell>
  );
}
