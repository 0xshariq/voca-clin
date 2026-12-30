import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminShell } from "@/features/admin/components/admin-shell";
import {
  AdminBadge,
  AdminKeyValues,
  AdminSection,
} from "@/features/admin/components/admin-ui";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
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
    .findOne({ _id: examinationId, "owner.kind": "platform" } as never);
  const scoped = await database
    .collection("platform_exam_authors")
    .findOne({ _id: examinationId, userId: actor.userId } as never);
  const governance = await (
    await getGovernanceRuntime(database)
  ).content.findById(examinationId);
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
        description="Publication, unpublication and retirement require independent approval for the exact version."
        title={`Examination ${examinationId}`}
      />
      <AdminSection
        action={
          <AdminBadge tone={retired ? "critical" : "info"}>
            {retired ? "retired" : active ? "active" : "draft"}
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
        <div className="grid gap-3 text-sm text-brand-teal">
          {scoped &&
            context.staff?.roles.includes("content_academic_administrator") &&
            !retired && (
              <Link href={`/admin/examinations/create?exam=${examinationId}`}>
                Edit draft
              </Link>
            )}
          {governance?.currentVersion && (
            <Link href={`/admin/content/${examinationId}`}>
              Review staged version {governance.currentVersion.versionId}
            </Link>
          )}
        </div>
      </AdminSection>
    </>,
  );
}
