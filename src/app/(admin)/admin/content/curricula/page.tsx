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
                    <>
                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-brand-teal">
                          Edit draft
                        </summary>
                        <form
                          action={editCurriculum}
                          className="mt-3 grid gap-3"
                        >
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
                                <option value="">
                                  Keep current activity or create a group
                                </option>
                                {choices.map((a) => (
                                  <option
                                    key={a.id}
                                    value={`${a.id}:${a.version}`}
                                  >
                                    {a.title} · v{a.version}
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : null}
                          <Label htmlFor={`${key}-label`}>
                            New section or group name
                          </Label>
                          <Input
                            id={`${key}-label`}
                            name="label"
                            maxLength={200}
                          />
                          <label>
                            Parent section
                            <select
                              name="parent"
                              className="block rounded border p-2"
                            >
                              <option value="">Top level</option>
                              {item.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <fieldset>
                            <legend>Prerequisites for new section</legend>
                            {item.nodes.map((n) => (
                              <label className="block" key={n.id}>
                                <input
                                  type="checkbox"
                                  name="prerequisite"
                                  value={n.id}
                                />{" "}
                                {n.label}
                              </label>
                            ))}
                          </fieldset>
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
                      {editable &&
                        item.nodes.map((node, index) => (
                          <details key={node.id} className="mt-2">
                            <summary className="cursor-pointer">
                              Edit {node.label}
                            </summary>
                            <form
                              action={editCurriculum}
                              className="grid gap-3"
                            >
                              <input type="hidden" name="id" value={item.id} />
                              <input
                                type="hidden"
                                name="name"
                                value={item.name}
                              />
                              <input
                                type="hidden"
                                name="reviewDomain"
                                value={record?.reviewDomain}
                              />
                              <input
                                type="hidden"
                                name="version"
                                value={item.version}
                              />
                              <input
                                type="hidden"
                                name="nodeId"
                                value={node.id}
                              />
                              <label htmlFor={node.id + "-label"}>
                                Section name
                                <Input
                                  id={node.id + "-label"}
                                  name="label"
                                  required
                                  maxLength={200}
                                  defaultValue={node.label}
                                />
                              </label>
                              <label htmlFor={node.id + "-position"}>
                                Position
                                <Input
                                  id={node.id + "-position"}
                                  name="position"
                                  type="number"
                                  min={1}
                                  max={item.nodes.length}
                                  defaultValue={index + 1}
                                />
                              </label>
                              <label>
                                Parent
                                <select
                                  name="parent"
                                  className="block rounded border p-2"
                                  defaultValue={node.parentId ?? ""}
                                >
                                  <option value="">Top level</option>
                                  {item.nodes
                                    .filter((n) => n.id !== node.id)
                                    .map((n) => (
                                      <option key={n.id} value={n.id}>
                                        {n.label}
                                      </option>
                                    ))}
                                </select>
                              </label>
                              <fieldset>
                                <legend>Prerequisites</legend>
                                {item.nodes
                                  .filter((n) => n.id !== node.id)
                                  .map((n) => (
                                    <label className="block" key={n.id}>
                                      <input
                                        type="checkbox"
                                        name="prerequisite"
                                        value={n.id}
                                        defaultChecked={node.prerequisiteNodeIds.includes(
                                          n.id,
                                        )}
                                      />{" "}
                                      {n.label}
                                    </label>
                                  ))}
                              </fieldset>
                              <label>
                                Replace activity
                                <select
                                  name="activity"
                                  className="block rounded border p-2"
                                >
                                  <option value="">Keep current content</option>
                                  {choices.map((a) => (
                                    <option
                                      key={a.id}
                                      value={a.id + ":" + a.version}
                                    >
                                      {a.title} · v{a.version}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label htmlFor={node.id + "-reason"}>
                                Reason
                                <Input
                                  id={node.id + "-reason"}
                                  name="reason"
                                  required
                                  maxLength={1000}
                                />
                              </label>
                              <div className="flex flex-wrap gap-2">
                                <Button>Save new version</Button>
                                <Button
                                  name="operation"
                                  value="remove"
                                  variant="outline"
                                >
                                  Remove section
                                </Button>
                              </div>
                            </form>
                          </details>
                        ))}
                    </>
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
