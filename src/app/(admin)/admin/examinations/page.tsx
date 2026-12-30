import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { PracticeImport } from "@/features/examinations/components/practice-import";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";

export const metadata: Metadata = {
  title: "Examination Governance | Platform Operations | VocaClin",
};

export const instant = false;

type PlatformExaminationRow = Readonly<{
  id: string;
  active: string | null;
  retired: boolean;
  revision: number;
}>;

export default async function AdminExaminationsPage() {
  const context = await evaluateCurrentStaffAccess("examinations.governance");
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/examinations"
      />
    );
  }
  const capabilities = context.permissions.map((permission) => permission.code);
  const database = await getDatabase();
  const documents = await database
    .collection("examinations")
    .find({ "owner.kind": "platform" })
    .sort({ _id: -1 })
    .limit(100)
    .toArray();
  const examinations: PlatformExaminationRow[] = documents.map((document) => ({
    id: String(document._id),
    active: typeof document.active === "string" ? document.active : null,
    retired: document.retired === true,
    revision: typeof document.revision === "number" ? document.revision : 0,
  }));
  return (
    <AdminShell
      activeLabel="Examination Governance"
      activePath="/admin/examinations"
      capabilities={capabilities}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        description="Manage platform examinations and review their exact versions."
        title="Examination Governance"
      />
      {context.staff?.roles.includes("content_academic_administrator") && (
        <div className="flex flex-wrap gap-4 text-sm font-medium text-brand-teal">
          <Link href="/admin/examinations/question-banks">Question banks</Link>
          <Link href="/admin/examinations/create">Create examination</Link>
        </div>
      )}
      {context.staff?.roles.includes("content_academic_administrator") && (
        <AdminSection title="Practice drafts">
          <PracticeImport />
        </AdminSection>
      )}
      <AdminSection title="Platform examinations">
        {examinations.length === 0 ? (
          <AdminEmpty>No platform examinations are recorded.</AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {examinations.map((examination) => (
              <li
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                key={examination.id}
              >
                <div>
                  <Link
                    className="font-semibold text-brand-teal hover:underline"
                    href={`/admin/examinations/${examination.id}`}
                  >
                    Examination {examination.id}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    Active version {examination.active ?? "none"} · revision{" "}
                    {examination.revision}
                  </p>
                </div>
                <AdminBadge tone={examination.retired ? "critical" : "info"}>
                  {examination.retired
                    ? "retired"
                    : examination.active
                      ? "active"
                      : "draft"}
                </AdminBadge>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
