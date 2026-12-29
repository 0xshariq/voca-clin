import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { AdminEmpty, AdminSection } from "@/features/admin/components/admin-ui";
import { editCurriculum } from "@/server/actions/admin/curriculum-drafts";
import { getCurriculumRuntime } from "@/server/application/composition/curriculum";
import { publishedActivityTitle } from "@/server/application/composition/curriculum-authoring";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { academicDomains } from "@/server/modules/governance";
export const metadata = { title: "Curricula | VocaClin" };
export default async function CurriculumPage(
  props: PageProps<"/admin/content/curricula">,
) {
  const context = await evaluateCurrentStaffAccess("content.governance");
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content/curricula"
      />
    );
  const author = context.staff?.roles.includes(
    "content_academic_administrator",
  );
  const [runtime, governance] = await Promise.all([
    getCurriculumRuntime(),
    getGovernanceRuntime(),
  ]);
  const [curricula, records] = await Promise.all([
    runtime.curricula.listForGovernance(),
    governance.content.listRecent(100),
  ]);
  const activities = await Promise.all(
    records
      .filter(
        (r) =>
          r.status === "published" && r.currentVersion?.module === "learning",
      )
      .map(async (r) => ({
        id: r.id,
        version: r.currentVersion?.versionId,
        title:
          r.currentVersion && (await publishedActivityTitle(r.currentVersion)),
      })),
  );
  const choices = activities.filter((a) => a.title);
  return (
    <AdminShell
      activeLabel="Content"
      activePath="/admin/content"
      capabilities={context.permissions.map((p) => p.code)}
      sessionStartedAtIso={
        context.outcome.actor.sessionStartedAt?.toISOString() ?? null
      }
    >
      <PageHeading
        title="Curricula"
        description="Create a draft and add published learning activities. Each change creates a new version."
      />
      <AdminFeedback searchParams={await props.searchParams} />
      {author && (
        <AdminSection title="New curriculum">
          <form action={editCurriculum} className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor="reviewDomain">Academic domain</Label>
              <select
                id="reviewDomain"
                name="reviewDomain"
                required
                defaultValue=""
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Select a domain
                </option>
                {academicDomains.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain.replaceAll("-", " ")}
                  </option>
                ))}
              </select>
            </div>
            <Label htmlFor="name">Curriculum name</Label>
            <Input id="name" name="name" required maxLength={200} />
            <Label htmlFor="reason">Reason</Label>
            <Input id="reason" name="reason" required maxLength={1000} />
            <Button className="justify-self-start">Create draft</Button>
          </form>
        </AdminSection>
      )}
      <AdminSection title="Recent versions">
        {curricula.length === 0 ? (
          <AdminEmpty>No curricula have been created.</AdminEmpty>
        ) : (
          <ul className="grid gap-4">
            {curricula.map((item) => {
              const record = records.find((r) => r.id === item.id);
              const editable =
                author &&
                item.status === "draft" &&
                record?.status === "draft" &&
                record.currentVersion?.versionId === String(item.version);
              const key = `${item.id}-${item.version}`;
              return (
                <li key={key} className="grid gap-3 rounded-lg border p-4">
                  <h3 className="font-semibold break-words">{item.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    Version {item.version} · {item.status}
                  </p>
                  {item.nodes.length > 0 && (
                    <ol className="list-decimal space-y-1 pl-5">
                      {item.nodes.map((n) => (
                        <li key={n.id} className="break-words">
                          {n.label}{" "}
                          {n.content.map((c) => (
                            <Link
                              key={c.contentId}
                              href={`/admin/content/${c.contentId}`}
                              className="text-brand-teal hover:underline"
                            >
                              View activity v{c.versionId}
                            </Link>
                          ))}
                        </li>
                      ))}
                    </ol>
                  )}
                  {record?.currentVersion?.versionId ===
                    String(item.version) && (
                    <Link
                      href={`/admin/content/${item.id}`}
                      className="text-sm text-brand-teal hover:underline"
                    >
                      Governance record
                    </Link>
                  )}
                  {editable && (
                    <details>
                      <summary className="cursor-pointer text-sm font-medium text-brand-teal">
                        Edit draft
                      </summary>
                      <form action={editCurriculum} className="mt-3 grid gap-3">
                        <input
                          type="hidden"
                          name="reviewDomain"
                          value={record?.reviewDomain}
                        />
                        <input type="hidden" name="id" value={item.id} />
                        <input
                          type="hidden"
                          name="version"
                          value={item.version}
                        />
                        <Label htmlFor={`${key}-name`}>Name</Label>
                        <Input
                          id={`${key}-name`}
                          name="name"
                          required
                          defaultValue={item.name}
                          maxLength={200}
                        />
                        {choices.length > 0 ? (
                          <>
                            <Label htmlFor={`${key}-activity`}>
                              Add activity
                            </Label>
                            <select
                              id={`${key}-activity`}
                              name="activity"
                              className="h-10 rounded-lg border border-input bg-background px-3"
                            >
                              <option value="">Keep existing structure</option>
                              {choices.map((a) => (
                                <option
                                  key={a.id}
                                  value={`${a.id}:${a.version}`}
                                >
                                  {a.title} · v{a.version}
                                </option>
                              ))}
                            </select>
                            <Label htmlFor={`${key}-label`}>
                              New section name
                            </Label>
                            <Input
                              id={`${key}-label`}
                              name="label"
                              maxLength={200}
                            />
                          </>
                        ) : (
                          <p className="text-sm">
                            Publish a learning activity before adding a section.
                          </p>
                        )}
                        <Label htmlFor={`${key}-reason`}>
                          Reason for change
                        </Label>
                        <Input
                          id={`${key}-reason`}
                          name="reason"
                          required
                          maxLength={1000}
                        />
                        <Button className="justify-self-start">
                          Save new version
                        </Button>
                      </form>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
