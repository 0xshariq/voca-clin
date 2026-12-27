import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/vocaclin/badge";
import { buttonVariants } from "@/components/vocaclin/button";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { membershipHasPermission } from "@/server/modules/organizations";

export const metadata: Metadata = {
  title: "Examinations | VocaClin Institution",
  description: "Author and publish organization-owned private examinations.",
};
export const instant = false;

export default async function InstitutionExaminationsPage({
  searchParams,
}: PageProps<"/institution/examinations">) {
  const params = await searchParams;
  const { actor, membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/examinations",
    });
  if (!membershipHasPermission(membership, organizationId, "examinations:read"))
    redirect("/institution?error=forbidden");
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: actor.userId,
  });
  const { repo, owner } = authoring.runtime();
  const exams = (await repo.list(owner)).sort((first, second) =>
    first.draft.title.localeCompare(second.draft.title),
  );
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Examinations",
  });
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  return (
    <InstitutionShell activeLabel="Examinations" navigation={navigation}>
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
          title="Examinations"
          description="Private examinations owned by this organization. Published versions are immutable and are delivered only through authorized assignments."
          action={
            authoring.canAuthor ? (
              <Link
                className={buttonVariants()}
                href={`/institution/examinations/create?${query}`}
              >
                New examination
              </Link>
            ) : undefined
          }
        />
        {!authoring.canAuthor ? (
          <output className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            Read-only view. Your role can review examinations but cannot author
            or publish them.
          </output>
        ) : null}
        <section
          aria-label="Organization examinations"
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="grid grid-cols-[1fr_auto] gap-4 bg-muted px-5 py-3 text-xs font-semibold text-muted-foreground">
            <span>Examination</span>
            <span>Status</span>
          </div>
          {exams.length ? (
            <ul className="list-none divide-y divide-border p-0">
              {exams.map((exam) => (
                <li key={exam.id}>
                  <Link
                    className="flex flex-col gap-2 px-5 py-4 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:flex-row md:items-center md:justify-between"
                    href={`/institution/examinations/${exam.id}?${query}`}
                  >
                    <div>
                      <h2 className="font-medium text-foreground">
                        {exam.draft.title || "Untitled examination"}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {exam.draft.purpose.replaceAll("_", " ")} ·{" "}
                        {exam.draft.settings.durationMinutes
                          ? `${exam.draft.settings.durationMinutes} minutes`
                          : "Untimed"}{" "}
                        · Version revision {exam.revision}
                      </p>
                    </div>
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
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-8 text-center">
              <h2 className="font-heading text-lg text-foreground">
                No organization examinations yet
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Build a private examination from your organization question
                banks, publish an exact version, then assign it to cohorts.
              </p>
            </div>
          )}
        </section>
      </main>
    </InstitutionShell>
  );
}
