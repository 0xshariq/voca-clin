import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent } from "@/components/vocaclin/card";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import {
  BankEditor,
  EditQuestion,
  QuestionEditor,
} from "@/features/question-bank/components/question-editor";
import { readInstitutionAuthorQuestion } from "@/server/actions/organizations/institution-authoring";
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { projectQuestion } from "@/server/modules/question-bank";

export const metadata: Metadata = {
  title: "Question bank | VocaClin Institution",
  description: "Author organization-owned questions and private answer keys.",
};
export const instant = false;

export default async function InstitutionQuestionBankPage({
  params,
  searchParams,
}: PageProps<"/institution/question-banks/[bankId]">) {
  const { bankId } = await params;
  const query = await searchParams;
  const { actor, membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: query.organizationId,
      path: `/institution/question-banks/${bankId}`,
    });
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: actor.userId,
  });
  if (!authoring.canReadBanks) redirect("/institution?error=forbidden");
  const store = authoring.runtime().banks;
  const banks = await store.list();
  const bank = banks.find((candidate) => candidate.id === bankId);
  if (!bank) notFound();
  const questions = await store.questions(bank.id);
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
          href={`/institution/question-banks?organizationId=${encodeURIComponent(organizationId)}`}
        >
          Question banks
        </Link>
        <PageHeading
          eyebrow={organization.name}
          title={bank.title}
          description="Published question versions are immutable. Editing a question creates a new version; existing examinations keep the exact version they pinned."
        />
        {authoring.canAuthor ? (
          <div className="grid gap-6">
            <BankEditor
              bank={{ id: bank.id, title: bank.title, revision: bank.revision }}
              base="/institution/question-banks"
              endpoint={endpoint}
            />
            <QuestionEditor
              bankId={bank.id}
              endpoint={endpoint}
              base="/institution/question-banks"
            />
          </div>
        ) : (
          <output className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            Read-only view. Answer keys are not available to your role.
          </output>
        )}
        <section aria-label="Bank questions" className="grid gap-4">
          <h2 className="font-heading text-xl font-semibold text-foreground">
            Questions ({questions.length})
          </h2>
          {questions.length ? (
            questions.map((question) => {
              const projected = projectQuestion(question);
              return (
                <Card key={question.id}>
                  <CardContent className="grid gap-3">
                    <p className="text-foreground">
                      {projected.content.prompt}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Version {question.revision} ·{" "}
                      {projected.content.fields.type.replaceAll("_", " ")} ·{" "}
                      {projected.content.domain.replaceAll("_", " ")}
                    </p>
                    {question.retired ? (
                      <p className="text-sm font-medium text-destructive">
                        Retired
                      </p>
                    ) : authoring.canAuthor ? (
                      <EditQuestion
                        bankId={bank.id}
                        id={question.id}
                        endpoint={endpoint}
                        base="/institution/question-banks"
                        label="Edit question"
                        readQuestion={readInstitutionAuthorQuestion.bind(
                          null,
                          organizationId,
                        )}
                      />
                    ) : null}
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">
              No questions in this bank yet.
            </p>
          )}
        </section>
      </main>
    </InstitutionShell>
  );
}
