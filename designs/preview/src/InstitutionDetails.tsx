import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select, panel } from "./design-system";
import type { InstitutionDestination } from "./WorkspaceCorrections";

export const institutionDetailViews = [
  { id: "institution-member-detail", name: "Member detail", parent: "members" },
  { id: "institution-invitations", name: "Invitation management", parent: "members" },
  { id: "institution-cohort-detail", name: "Cohort detail and membership", parent: "cohorts" },
  { id: "institution-assignment-builder", name: "Assignment builder", parent: "assignments" },
  { id: "institution-assignment-detail", name: "Assignment detail and withdrawal", parent: "assignments" },
] as const satisfies readonly { id: string; name: string; parent: InstitutionDestination }[];

export type InstitutionDetailView = typeof institutionDetailViews[number]["id"];
type InviteState = "Pending" | "Expired" | "Revoked" | "Accepted";
type Invite = { address: string; state: InviteState; expires?: number };
const day = 86_400_000;
export const cohort = "BSN Year 2 · A";
const people = [
  { name: "Amara Okafor", initials: "AO", role: "Learner", address: "amara@example.test" },
  { name: "Tomás Herrera", initials: "TH", role: "Learner", address: "tomas@example.test" },
];
export const institutionResources = [
  { id: "ward-vocabulary", title: "Ward Vocabulary Essentials", kind: "Platform course" },
  { id: "pharmacy-terminology", title: "Pharmacy Terminology", kind: "Platform course" },
  { id: "handover-exam", title: "Clinical Handover Examination", kind: "Private institution examination" },
];
const resources = institutionResources;
type Draft = { resource: string; target: string; due: string };
export function initialInstitutionDetails() {
  const now = Date.now();
  return {
    invites: [
      { address: "priya@example.test", state: "Pending", expires: now + 4 * day },
      { address: "maya@example.test", state: "Expired", expires: now - day },
      { address: "tomas@example.test", state: "Accepted" },
      { address: "noor@example.test", state: "Revoked" },
    ] as Invite[],
    roster: [people[0].address],
    draft: null as Draft | null,
  };
}

export type InstitutionDetailsData = ReturnType<typeof initialInstitutionDetails>;
type Go = (view: InstitutionDetailView) => void;
type DetailProps = {
  data: InstitutionDetailsData;
  update: (change: (data: InstitutionDetailsData) => InstitutionDetailsData) => void;
  go: Go;
};

function Jump({ view, go, children }: { view: InstitutionDetailView; go: Go; children: ReactNode }) {
  return <Link href={`#${view}`} className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(view); }}>{children} <span aria-hidden="true">→</span></Link>;
}

export function Tag({ children, caution = false }: { children: ReactNode; caution?: boolean }) {
  return <span className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold text-ink ${caution ? "bg-amber" : "bg-soft-teal"}`}>{children}</span>;
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <section className={`${panel} grid min-w-0 content-start gap-3 p-5`}><Heading>{title}</Heading>{children}</section>;
}

export function Facts({ rows }: { rows: [string, string][] }) {
  return <dl className="divide-y divide-line">{rows.map(([label, value]) => <div key={label} className="grid gap-1 py-3 first:pt-0 last:pb-0 @min-[64rem]:grid-cols-2"><dt className="text-muted">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}</dl>;
}

export const detailGrid = "grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]";
const formatDate = (value: number) => new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(value);

export function InstitutionDetailLinks({ active, data, go }: { active: InstitutionDestination; data: InstitutionDetailsData; go: Go }) {
  if (active === "members") return <Card title="Sample membership records">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><div><p className="font-semibold">{people[0].name}</p><p className="text-muted">Learner · Accepted membership</p></div><Jump view="institution-member-detail" go={go}>View member</Jump></div>
    <div className="border-t border-line pt-2"><Jump view="institution-invitations" go={go}>Manage sample invitations</Jump></div>
  </Card>;
  if (active === "cohorts") return <Card title="Sample cohort">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><div><p className="font-semibold">{cohort}</p><p className="text-muted">{data.roster.length} sample {data.roster.length === 1 ? "learner" : "learners"}</p></div><Jump view="institution-cohort-detail" go={go}>View cohort</Jump></div>
  </Card>;
  if (active === "assignments") return <Card title="Sample assignments">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><div><p className="font-semibold">{resources[0].title}</p><p className="text-muted">{cohort} · Mandatory sample</p></div><Jump view="institution-assignment-detail" go={go}>View assignment</Jump></div>
    <div className="border-t border-line pt-2"><Jump view="institution-assignment-builder" go={go}>{data.draft ? "Edit preview draft" : "Build an assignment draft"}</Jump></div>
  </Card>;
  return null;
}

type Confirmation = { title: string; copy: string; action: string; apply: () => void };
function useConfirmation() {
  const [pending, setPending] = useState<Confirmation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const fallback = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
  }, [pending]);
  return {
    confirm: (item: Confirmation, returnTo?: HTMLElement | null) => { trigger.current = document.activeElement as HTMLElement; fallback.current = returnTo ?? null; setPending(item); },
    modal: <dialog ref={dialog} aria-labelledby="institution-confirm-title" aria-describedby="institution-confirm-copy" className={`${panel} m-auto w-11/12 max-w-lg p-5 text-ink backdrop:bg-admin/60`} onClose={() => {
      setPending(null);
      (trigger.current?.isConnected ? trigger.current : fallback.current)?.focus();
    }}>{pending && <div className="grid gap-4">
      <Heading id="institution-confirm-title">{pending.title}</Heading>
      <p id="institution-confirm-copy" className="text-muted">{pending.copy}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button tone="secondary" onClick={() => dialog.current?.close()}>Cancel</Button>
        <Button onClick={() => { pending.apply(); dialog.current?.close(); }}>{pending.action}</Button>
      </div>
    </div>}</dialog>,
  };
}

function MemberDetail({ data, go }: DetailProps) {
  const member = people[0];
  const inCohort = data.roster.includes(member.address);
  return <div className={detailGrid}>
    <Card title="Membership">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft-teal font-bold">{member.initials}</span>
        <div className="min-w-0 flex-1"><Heading level={3}>{member.name}</Heading><p className="break-all text-muted">{member.address}</p></div>
        <Tag>Accepted</Tag>
      </div>
      <Facts rows={[["Institution role", member.role], ["Cohort", inCohort ? cohort : "No sample cohort membership"]]} />
      {inCohort && <Jump view="institution-cohort-detail" go={go}>View cohort membership</Jump>}
    </Card>
    <Card title="Access and privacy">
      <Tag>Read-only role</Tag>
      <p className="text-muted">The role belongs to this institution. Role changes are not available.</p>
      <p className="text-muted">Personal goals, practice and feedback are not displayed here. Viewing a member does not authorize access to their private learning.</p>
    </Card>
  </div>;
}

function Invitations({ data, update }: DetailProps) {
  const [filter, setFilter] = useState("All");
  const [status, setStatus] = useState("");
  const { confirm, modal } = useConfirmation();
  const visible = data.invites.map((invite) => invite.state === "Pending" && invite.expires !== undefined && invite.expires <= Date.now() ? { ...invite, state: "Expired" as const } : invite)
    .filter((invite) => filter === "All" || invite.state === filter);
  function change(invite: Invite, action: "Resend" | "Revoke") {
    confirm({
      title: `${action} sample invitation?`,
      copy: action === "Resend" ? `For ${invite.address}, resending replaces the previous invitation and starts a new seven-day window. No link or email is generated here.` : `This marks the invitation for ${invite.address} revoked in this preview. It does not affect an accepted membership.`,
      action: `${action} in preview`,
      apply: () => {
        const expires = Date.now() + 7 * day;
        update((current) => ({ ...current, invites: current.invites.map((item) => item.address !== invite.address ? item : action === "Resend" ? { ...item, state: "Pending", expires } : { ...item, state: "Revoked", expires: undefined }) }));
        setStatus(action === "Resend" ? `Sample invitation refreshed for ${invite.address}. No email was sent.` : `Sample invitation revoked for ${invite.address}.`);
      },
    }, document.getElementById("institution-invite-filter"));
  }
  return <div className={detailGrid}>
    <Card title="Invitation records">
      <label className="grid max-w-xs gap-2 font-semibold">Invitation status
        <Select id="institution-invite-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>{["All", "Pending", "Expired", "Revoked", "Accepted"].map((state) => <option key={state}>{state}</option>)}</Select>
      </label>
      <p role="status" className="text-muted">{visible.length} shown.{status && ` ${status}`}</p>
      {visible.length ? <ul className="divide-y divide-line border-t border-line">{visible.map((invite) => <li key={invite.address} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="break-all font-semibold">{invite.address}</span><Tag caution={invite.state === "Expired" || invite.state === "Revoked"}>{invite.state}</Tag></div>
          {invite.expires !== undefined && <p className="mt-1 text-muted">{invite.state === "Expired" ? "Expired" : "Expires"} {formatDate(invite.expires)}</p>}</div>
        {(invite.state === "Pending" || invite.state === "Expired") && <div className="flex flex-wrap gap-2">
          <Button tone="secondary" aria-label={`Resend invitation for ${invite.address}`} onClick={() => change(invite, "Resend")}>Resend</Button>
          {invite.state === "Pending" && <Button tone="secondary" aria-label={`Revoke invitation for ${invite.address}`} onClick={() => change(invite, "Revoke")}>Revoke</Button>}
        </div>}
      </li>)}</ul> : <p className="rounded-control bg-canvas p-3 text-muted">No sample invitations match this status.</p>}
    </Card>
    <Card title="Sharing an invitation">
      <p className="text-muted">An invitation is single-use, expires after seven days and must be accepted with the invitee’s verified email. Pending invitations do not count as accepted memberships.</p>
      <p className="text-muted">Authorized staff can share real links outside the platform. Creating links and copying them are not available here; email delivery is deferred.</p>
    </Card>
    {modal}
  </div>;
}

function CohortDetail({ data, update, go }: DetailProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const { confirm, modal } = useConfirmation();
  const search = useRef<HTMLInputElement>(null);
  const matches = people.filter((person) => data.roster.includes(person.address) && `${person.name} ${person.address}`.toLowerCase().includes(query.trim().toLowerCase()));
  const candidates = people.filter((person) => !data.roster.includes(person.address));
  function change(address: string, add: boolean) {
    update((current) => ({ ...current, roster: add ? [...new Set([...current.roster, address])] : current.roster.filter((item) => item !== address) }));
    setStatus(`${people.find((person) => person.address === address)?.name} ${add ? "added to" : "removed from"} the sample cohort.`);
    search.current?.focus();
  }
  return <div className={detailGrid}>
    <Card title={cohort}>
      <Tag>{data.roster.length} sample {data.roster.length === 1 ? "learner" : "learners"}</Tag>
      <label className="grid max-w-sm gap-2 font-semibold">Search cohort members<Input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or sample email" /></label>
      <p role="status" className="text-muted">{matches.length} shown.{status && ` ${status}`}</p>
      {matches.length ? <ul className="divide-y divide-line border-t border-line">{matches.map((person) => <li key={person.address} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0"><p className="font-semibold">{person.name}</p><p className="break-all text-muted">{person.address}</p>{person.address === people[0].address && <Jump view="institution-member-detail" go={go}>View member detail</Jump>}</div>
        <Button tone="secondary" aria-label={`Remove ${person.name} from sample cohort`} onClick={() => confirm({ title: "Remove sample cohort member?", copy: `${person.name} will leave this sample cohort only. Their institution membership and role will not change.`, action: "Remove from sample cohort", apply: () => change(person.address, false) }, search.current)}>Remove</Button>
      </li>)}</ul> : <p className="rounded-control bg-canvas p-3 text-muted">{data.roster.length ? "No cohort members match your search." : "This sample cohort has no members."}</p>}
    </Card>
    <Card title="Add a sample member">
      <p className="text-muted">Choose from accepted institution members not already in this cohort. This does not grant access to learning or change institution roles.</p>
      {candidates.length ? <ul className="grid gap-2">{candidates.map((person) => <li className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2" key={person.address}><span className="font-semibold">{person.name}</span><Button tone="secondary" aria-label={`Add ${person.name} to sample cohort`} onClick={() => change(person.address, true)}>Add</Button></li>)}</ul> : <p className="text-muted">All sample members are already in this cohort.</p>}
    </Card>
    {modal}
  </div>;
}

function AssignmentBuilder({ data, update }: DetailProps) {
  const [draft, setDraft] = useState<Draft>(data.draft ?? { resource: "", target: "", due: "" });
  const [review, setReview] = useState(false);
  const [saved, setSaved] = useState(false);
  const reviewHeading = useRef<HTMLDivElement>(null);
  const resource = resources.find((item) => item.id === draft.resource);
  useEffect(() => { if (review) reviewHeading.current?.focus(); }, [review]);
  return <div className={detailGrid}>
    <Card title={review ? "Review assignment draft" : "Configure assignment draft"}>
      {!review ? <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); setSaved(false); setReview(true); }}>
        <label className="grid gap-2 font-semibold">Learning resource<Select required value={draft.resource} onChange={(event) => setDraft({ ...draft, resource: event.target.value })}><option value="">Select a resource</option>{resources.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.kind}</option>)}</Select></label>
        <label className="grid gap-2 font-semibold">Target cohort<Select required value={draft.target} onChange={(event) => setDraft({ ...draft, target: event.target.value })}><option value="">Select a cohort</option><option value={cohort}>{cohort}</option></Select></label>
        <label className="grid gap-2 font-semibold">Due date (optional)<Input type="date" value={draft.due} onChange={(event) => setDraft({ ...draft, due: event.target.value })} /></label>
        <Button type="submit" className="w-fit">Review draft</Button>
      </form> : <div className="grid gap-4">
        <div tabIndex={-1} ref={reviewHeading}><Heading level={3}>Draft summary</Heading></div>
        <Facts rows={[["Resource", resource?.title ?? "None selected"], ["Resource type", resource?.kind ?? "Not selected"], ["Target cohort", draft.target], ["Due date", draft.due ? formatDate(new Date(`${draft.due}T12:00`).getTime()) : "Not set"]]} />
        <div className="flex flex-wrap gap-2"><Button tone="secondary" onClick={() => setReview(false)}>Edit draft</Button><Button onClick={() => { update((current) => ({ ...current, draft })); setSaved(true); }}>Save preview draft</Button></div>
        <p role="status" className="text-muted">{saved ? "Draft saved for this preview session. Nothing was assigned or sent." : ""}</p>
      </div>}
    </Card>
    <Card title="Delivery unavailable">
      <Tag caution>Draft only</Tag>
      <p className="text-muted">This draft references an existing sample resource; it does not copy it or grant enrolment. Saving leaves learner access unchanged.</p>
      <p className="text-muted">Publishing, notification delivery, availability rules and attempt limits are not configured here.</p>
    </Card>
  </div>;
}

function AssignmentDetail() {
  const [scenario, setScenario] = useState("mandatory");
  return <div className={detailGrid}>
    <Card title={resources[0].title}>
      <Tag>Sample assignment</Tag>
      <Facts rows={[["Resource type", resources[0].kind], ["Assigned cohort", cohort], ["Source", "Institution assignment"], ["Due date", "No sample deadline"]]} />
      <p className="text-muted">This assignment does not itself grant learning access. Personal enrolments and their history are separate.</p>
    </Card>
    <Card title="Learner withdrawal">
      <label className="grid gap-2 font-semibold">Withdrawal preview scenario<Select value={scenario} onChange={(event) => setScenario(event.target.value)}><option value="mandatory">Mandatory assignment</option><option value="unconfirmed">Optional assignment · permission not confirmed</option></Select></label>
      <div role="status" className="grid gap-2 rounded-control bg-canvas p-3">
        <Tag caution>Withdrawal unavailable</Tag>
        <p className="text-muted">{scenario === "mandatory" ? "Learners cannot withdraw from mandatory institution assignments." : "Withdrawal from an optional institution enrolment requires explicit permission. None is confirmed in this preview."}</p>
      </div>
      <p className="text-muted">No enrolment status, progress or history changes here.</p>
    </Card>
  </div>;
}

export default function InstitutionDetails({ view, ...props }: DetailProps & { view: InstitutionDetailView }) {
  switch (view) {
    case "institution-member-detail": return <MemberDetail {...props} />;
    case "institution-invitations": return <Invitations {...props} />;
    case "institution-cohort-detail": return <CohortDetail {...props} />;
    case "institution-assignment-builder": return <AssignmentBuilder {...props} />;
    case "institution-assignment-detail": return <AssignmentDetail />;
  }
}
