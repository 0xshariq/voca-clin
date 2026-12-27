import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { BankEditor } from "@/features/question-bank/components/question-editor";
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { loadInstitutionMembership } from "@/server/application/institution-context";

export const metadata: Metadata = {
  title: "Question Banks | VocaClin Institution",
  description: "Manage organization-owned private question banks.",
};
export const instant = false;

export default async function InstitutionQuestionBanksPage({
  searchParams,
}: PageProps<"/institution/question-banks">) {
  const params = await searchParams;
  const { actor, membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/question-banks",
    });
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: actor.userId,
  });
  if (!authoring.canReadBanks) redirect("/institution?error=forbidden");
  const banks = await authoring.runtime().banks.list();
  const endpoint = `/institution/examinations/commands?organizationId=${encodeURIComponent(organizationId)}`;
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Question Banks",
  });
  return (
    <InstitutionShell activeLabel="Question Banks" navigation={navigation}>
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
          title="Question Banks"
          description="Organization-owned private question banks. Personal banks stay separate, and these questions are never shared across organizations."
        />
        {!authoring.canAuthor ? (
          <output className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            Your role has read-only access to question banks. Only owners,
            admins and coordinators can author questions.
          </output>
        ) : null}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.6fr)]">
          <section
            aria-label="Organization question banks"
            className="grid gap-4"
          >
            {banks.length ? (
              banks.map((bank) => (
                <Link
                  key={bank.id}
                  className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-brand-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  href={`/institution/question-banks/${bank.id}?organizationId=${encodeURIComponent(organizationId)}`}
                >
                  <h2 className="font-heading text-lg font-semibold text-foreground">
                    {bank.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Revision {bank.revision} · Organization private
                  </p>
                </Link>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <h2 className="font-heading text-lg text-foreground">
                  No question banks yet
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Create an organization bank to start authoring questions for
                  institutional examinations.
                </p>
              </div>
            )}
          </section>
          {authoring.canAuthor ? (
            <Card>
              <CardHeader>
                <CardTitle>New question bank</CardTitle>
              </CardHeader>
              <CardContent>
                <BankEditor
                  endpoint={endpoint}
                  base="/institution/question-banks"
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </main>
    </InstitutionShell>
  );
}
