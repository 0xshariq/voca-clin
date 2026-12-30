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

import { Builder } from "@/features/examinations/components/examination-builder";
import { examStore } from "@/server/modules/examinations";
export default async function PlatformEditor(
  props: PageProps<"/admin/examinations/create">,
) {
  const context = await evaluateCurrentStaffAccess("examinations.governance", {
    sensitive: true,
  });
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/examinations/create"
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
  const id = typeof query.exam === "string" ? query.exam : null;
  const scope =
    id &&
    (await author.db
      .collection<{ _id: string; userId: string }>("platform_exam_authors")
      .findOne({ _id: id, userId: author.userId }));
  const existing = scope ? await examStore(author.db).get(scope._id) : null;
  if (
    id &&
    (!existing || existing.retired || existing.owner.kind !== "platform")
  )
    return shell(
      <AdminNotice tone="critical">Examination unavailable.</AdminNotice>,
    );
  const choices = await Promise.all(
    author.banks.map(async (bank) =>
      (await author.store.questions(bank.id))
        .filter((q) => !q.retired)
        .map((q) => {
          const question = projectQuestion(q);
          return {
            id: question.id,
            version: question.version,
            prompt: question.content.prompt,
            bank: bank.title,
          };
        }),
    ),
  );
  return shell(
    <>
      <PageHeading
        title={existing ? "Edit examination" : "Create examination"}
        description="Save a draft or stage an exact version for review. Publication requires a separate approval."
      />
      <Link className="text-brand-teal hover:underline" href={bankBase}>
        Question banks
      </Link>
      <AdminSection title="Examination draft">
        <Builder
          mode="platform"
          existing={existing ?? undefined}
          questions={choices.flat()}
          endpoint={endpoint}
          base="/admin/examinations"
          bankBase={bankBase}
        />
      </AdminSection>
    </>,
  );
}
