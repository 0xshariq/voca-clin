import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminNotice,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { platformAuthor } from "@/server/application/composition/platform-authoring";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { projectQuestion } from "@/server/modules/question-bank";

const endpoint = "/admin/examinations/commands";
const bankBase = "/admin/examinations/question-banks";

import {
  BankEditor,
  QuestionEditor,
} from "@/features/question-bank/components/question-editor";
export default async function PlatformEditor(
  props: PageProps<"/admin/examinations/question-banks">,
) {
  const context = await evaluateCurrentStaffAccess("examinations.governance", {
    sensitive: true,
  });
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/examinations/question-banks"
      />
    );
  const author = await platformAuthor();
  const query = await props.searchParams;
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Examination Governance"
      activePath="/admin/examinations"
      capabilities={context.permissions.map((p) => p.code)}
      sessionStartedAtIso={
        context.outcome.status === "authorized"
          ? (context.outcome.actor.sessionStartedAt?.toISOString() ?? null)
          : null
      }
    >
      {children}
    </AdminShell>
  );
  if (!author)
    return shell(
      <AdminNotice tone="critical">
        Platform authoring requires a Content & Academic Admin.
      </AdminNotice>,
    );
  const selected = author.banks.find((b) => b.id === query.bank);
  const questions = selected ? await author.store.questions(selected.id) : [];
  return shell(
    <>
      <PageHeading
        title="Platform question banks"
        description="Create a bank and add text questions. Staging an examination preserves the selected versions."
      />
      <AdminSection title="New bank">
        <BankEditor endpoint={endpoint} base={bankBase} />
      </AdminSection>
      <AdminSection title="Your banks">
        <ul className="grid gap-2">
          {author.banks.map((bank) => (
            <li key={bank.id}>
              <Link
                className="text-brand-teal hover:underline"
                href={`${bankBase}?bank=${bank.id}`}
              >
                {bank.title}
              </Link>
            </li>
          ))}
        </ul>
      </AdminSection>
      {selected && (
        <AdminSection title={selected.title}>
          <BankEditor bank={selected} endpoint={endpoint} base={bankBase} />
          <div className="grid gap-3">
            {questions
              .filter((q) => !q.retired)
              .map((q) => (
                <details className="rounded-lg border p-3" key={q.id}>
                  <summary className="cursor-pointer break-words">
                    {projectQuestion(q).content.prompt}
                  </summary>
                  <QuestionEditor
                    bankId={selected.id}
                    previous={{ ...projectQuestion(q), key: q.key }}
                    base={bankBase}
                    endpoint={endpoint}
                  />
                </details>
              ))}
          </div>
          <QuestionEditor
            bankId={selected.id}
            base={bankBase}
            endpoint={endpoint}
          />
        </AdminSection>
      )}
    </>,
  );
}
