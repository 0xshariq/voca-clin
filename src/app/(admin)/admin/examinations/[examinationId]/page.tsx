import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminEmpty,
  AdminKeyValues,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";

export const metadata: Metadata = {
  title: "Examination governance detail | Platform Operations | VocaClin",
};

export const instant = false;

export default async function AdminExaminationDetailPage(
  props: PageProps<"/admin/examinations/[examinationId]">,
) {
  const [{ examinationId }, context] = await Promise.all([
    props.params,
    evaluateCurrentStaffAccess("examinations.governance"),
  ]);
  if (context.outcome.status !== "authorized") {
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath={`/admin/examinations/${examinationId}`}
      />
    );
  }
  const actor = context.outcome.actor;
  const capabilities = context.permissions.map((permission) => permission.code);
  const database = await getDatabase();
  const document = await database
    .collection("examinations")
    .findOne({ _id: examinationId } as never);
  const shell = (children: React.ReactNode) => (
    <AdminShell
      activeLabel="Examination Governance"
      activePath="/admin/examinations"
      capabilities={capabilities}
      sessionStartedAtIso={actor.sessionStartedAt?.toISOString() ?? null}
    >
      <p className="mb-3 text-sm">
        <Link
          className="text-brand-teal hover:underline"
          href="/admin/examinations"
        >
          ← Back to Examination Governance
        </Link>
      </p>
      {children}
    </AdminShell>
  );
  if (!document) {
    return shell(
      <PageHeading
        description="The platform examination was not found."
        title="Examination not found"
      />,
    );
  }
  const active = typeof document.active === "string" ? document.active : null;
  const retired = document.retired === true;
  return shell(
    <>
      <PageHeading
        description="Read-only governance overview. Publication, unpublication and retirement require independent two-person approval for the exact version."
        title={`Examination ${examinationId}`}
      />
      <AdminSection
        action={
          <AdminBadge tone={retired ? "critical" : "info"}>
            {retired ? "retired" : "active"}
          </AdminBadge>
        }
        title="Examination record"
      >
        <AdminKeyValues
          entries={[
            ["Examination ID", examinationId],
            ["Owner", "Platform"],
            ["Active version", active ?? "None"],
            ["Retired", retired ? "Yes" : "No"],
            [
              "Revision",
              typeof document.revision === "number"
                ? String(document.revision)
                : "Unknown",
            ],
            [
              "Institution authorization records",
              "No institution examination authorization record is recorded for this version",
            ],
          ]}
        />
        <AdminEmpty>
          Question-bank and answer-key content is never exposed through the
          staff governance view.
        </AdminEmpty>
      </AdminSection>
    </>,
  );
}
