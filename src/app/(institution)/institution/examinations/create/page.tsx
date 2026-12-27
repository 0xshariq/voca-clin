import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InstitutionShell } from "@/components/vocaclin/institution-shell";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { Builder } from "@/features/examinations/components/examination-builder";
import { buildInstitutionNavigation } from "@/features/organizations/components/institution-navigation";
import { getInstitutionAuthoringRuntime } from "@/server/application/composition/institution-examinations";
import { loadInstitutionMembership } from "@/server/application/institution-context";
import { projectQuestion } from "@/server/modules/question-bank";

export const metadata: Metadata = {
  title: "Create examination | VocaClin Institution",
  description:
    "Build a private organization examination from its question banks.",
};
export const instant = false;

export default async function CreateInstitutionExaminationPage({
  searchParams,
}: PageProps<"/institution/examinations/create">) {
  const params = await searchParams;
  const { actor, membership, organization, organizationId } =
    await loadInstitutionMembership({
      organizationId: params.organizationId,
      path: "/institution/examinations/create",
    });
  const authoring = await getInstitutionAuthoringRuntime({
    organizationId,
    actorUserId: actor.userId,
  });
  if (!authoring.canAuthor) redirect("/institution?error=forbidden");
  const { banks } = authoring.runtime();
  const bankList = await banks.list();
  const bankQuestions = await Promise.all(
    bankList.map(async (bank) => ({
      bank,
      questions: await banks.questions(bank.id),
    })),
  );
  const questions: Array<{
    id: string;
    version: string;
    prompt: string;
    bank: string;
  }> = [];
  for (const { bank, questions: bankQuestionList } of bankQuestions) {
    for (const question of bankQuestionList) {
      if (question.retired) continue;
      const projected = projectQuestion(question);
      questions.push({
        id: projected.id,
        version: projected.version,
        prompt: projected.content.prompt,
        bank: bank.title,
      });
    }
  }
  const query = `organizationId=${encodeURIComponent(organizationId)}`;
  const navigation = buildInstitutionNavigation({
    organizationId,
    membership,
    activeLabel: "Examinations",
  });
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
          title="Create private examination"
          description="Build the draft, then publish an immutable version. Deliver it to learners by assigning that version to cohorts."
        />
        <Builder
          mode="institution"
          questions={questions}
          endpoint={`/institution/examinations/commands?${query}`}
          base="/institution/examinations"
          bankBase={`/institution/question-banks?${query}`}
        />
      </main>
    </InstitutionShell>
  );
}
