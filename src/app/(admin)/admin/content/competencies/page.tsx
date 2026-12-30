import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { AdminAccessState } from "@/features/admin/components/admin-access-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { AdminEmpty, AdminSection } from "@/features/admin/components/admin-ui";
import { proposeCompetency } from "@/server/actions/admin/competencies";
import { publishedActivityTitle } from "@/server/application/composition/curriculum-authoring";
import { getGovernanceRuntime } from "@/server/application/composition/governance";
import { getProgressCompetenciesRuntime } from "@/server/application/composition/progress-competencies";
import { evaluateCurrentStaffAccess } from "@/server/application/composition/staff-access";
import { academicDomains } from "@/server/modules/governance";
import { languageSkills } from "@/shared/contracts/learning/activity-content";
export const metadata = { title: "Competencies | VocaClin" };
function ReviewFields({ prefix }: { prefix: string }) {
  return (
    <>
      <Label htmlFor={`${prefix}-domain`}>Academic domain</Label>
      <select
        className="rounded-lg border p-2"
        id={`${prefix}-domain`}
        name="domain"
        required
        defaultValue=""
      >
        <option value="" disabled>
          Select domain
        </option>
        {academicDomains.map((d) => (
          <option key={d} value={d}>
            {d.replaceAll("-", " ")}
          </option>
        ))}
      </select>
      <Label htmlFor={`${prefix}-reviewer`}>
        Independent reviewer qualification ID
      </Label>
      <Input
        id={`${prefix}-reviewer`}
        name="reviewerId"
        required
        maxLength={160}
      />
      <Label htmlFor={`${prefix}-reason`}>Reason</Label>
      <Input id={`${prefix}-reason`} name="reason" required maxLength={1000} />
      <Button className="justify-self-start">Submit for approval</Button>
    </>
  );
}
export default async function CompetencyPage(
  props: PageProps<"/admin/content/competencies">,
) {
  const context = await evaluateCurrentStaffAccess("content.governance");
  if (context.outcome.status !== "authorized")
    return (
      <AdminAccessState
        outcome={context.outcome}
        signInRedirectPath="/admin/content/competencies"
      />
    );
  const author = context.staff?.roles.includes(
    "content_academic_administrator",
  );
  const runtime = await getProgressCompetenciesRuntime();
  const [definitions, mappings, records] = await Promise.all([
    runtime.competencies.listCurrent(),
    runtime.mappings.listForGovernance(),
    (await getGovernanceRuntime()).content.listRecent(100),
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
  const active = definitions.filter((d) => d.lifecycle === "active");
  const latest = new Map<string, number>();
  for (const m of mappings)
    latest.set(m.id, Math.max(latest.get(m.id) ?? 0, m.revision));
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
        title="Competencies and evidence"
        description="Approved mappings apply prospectively. Participation records document activity completion."
      />
      <AdminFeedback searchParams={await props.searchParams} />
      {author && (
        <AdminSection title="Propose a competency">
          <form action={proposeCompetency} className="grid gap-3">
            <input type="hidden" name="kind" value="competency" />
            <label>
              Parent competency
              <select className="block rounded border p-2" name="parent">
                <option value="">Top level</option>
                {active.map((c) => (
                  <option key={c.id} value={c.id + ":" + c.version}>
                    {c.name} · v{c.version}
                  </option>
                ))}
              </select>
            </label>
            <Label htmlFor="code">Stable code</Label>
            <Input id="code" name="code" required maxLength={100} />
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required maxLength={160} />
            <Label htmlFor="outcome">Learning outcome</Label>
            <Input id="outcome" name="outcome" required maxLength={160} />
            <Label htmlFor="skill">Skill</Label>
            <select className="rounded-lg border p-2" id="skill" name="skill">
              {languageSkills.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ReviewFields prefix="competency" />
          </form>
        </AdminSection>
      )}
      <AdminSection title="Current definitions">
        {definitions.length === 0 ? (
          <AdminEmpty>No competencies have been activated.</AdminEmpty>
        ) : (
          <ul className="grid gap-2">
            {definitions.map((d) => (
              <li key={d.id} className="break-words rounded-lg border p-3">
                {d.name} · {d.code} · v{d.version} · {d.lifecycle}
                <p className="text-sm text-muted-foreground">{d.description}</p>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
      {author && (
        <AdminSection title="Propose a participation mapping">
          {!choices.length || !active.length ? (
            <AdminEmpty>
              Publish an activity and activate a competency to create a mapping.
            </AdminEmpty>
          ) : (
            <form action={proposeCompetency} className="grid gap-3">
              <input type="hidden" name="kind" value="mapping" />
              <label>
                <input type="checkbox" name="historical" value="true" /> Request
                historical participation backfill for this exact activity
                version
              </label>
              <Label htmlFor="activity">Published activity</Label>
              <select
                className="rounded-lg border p-2"
                id="activity"
                name="activity"
              >
                {choices.map((a) => (
                  <option value={`${a.id}:${a.version}`} key={a.id}>
                    {a.title} · v{a.version}
                  </option>
                ))}
              </select>
              <Label htmlFor="competency">Competency</Label>
              <select
                className="rounded-lg border p-2"
                id="competency"
                name="competency"
              >
                {active.map((c) => (
                  <option key={c.id} value={`${c.id}:${c.version}`}>
                    {c.name} · v{c.version}
                  </option>
                ))}
              </select>
              <ReviewFields prefix="mapping" />
            </form>
          )}
        </AdminSection>
      )}
      <AdminSection title="Mapping history">
        {mappings.length === 0 ? (
          <AdminEmpty>No mappings have been approved.</AdminEmpty>
        ) : (
          <ul className="grid gap-3">
            {mappings.map((m) => (
              <li
                className="rounded-lg border p-3 break-words"
                key={`${m.id}-${m.revision}`}
              >
                {m.sourceActivityId} · v{m.sourcePublishedVersionId} ·{" "}
                {definitions.find((d) => d.id === m.competencyId)?.name ??
                  m.competencyId}{" "}
                · revision {m.revision}
                {author && latest.get(m.id) === m.revision && !m.retiredAt && (
                  <details>
                    <summary className="cursor-pointer text-brand-teal">
                      Propose a revision
                    </summary>
                    <form action={proposeCompetency} className="grid gap-3">
                      <input type="hidden" name="kind" value="mapping" />
                      <input type="hidden" name="id" value={m.id} />
                      <input
                        type="hidden"
                        name="revision"
                        value={m.revision + 1}
                      />
                      <input
                        type="hidden"
                        name="activity"
                        value={`${m.sourceActivityId}:${m.sourcePublishedVersionId}`}
                      />
                      <Label htmlFor={m.id}>Competency</Label>
                      <select
                        className="rounded-lg border p-2"
                        id={m.id}
                        name="competency"
                      >
                        {active.map((d) => (
                          <option key={d.id} value={`${d.id}:${d.version}`}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <ReviewFields prefix={m.id} />
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
    </AdminShell>
  );
}
