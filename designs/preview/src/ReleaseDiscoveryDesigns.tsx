import { useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select, panel } from "./design-system";
import { Card, Facts, Tag } from "./InstitutionDetails";

export const credentialDesignViews = [
  { id: "learner-credential-detail", name: "Credential detail and status history" },
  { id: "learner-credential-claims", name: "Institution and external credential claims" },
] as const;
export const discoveryDesignViews = [
  { id: "public-discovery-search", name: "Public discovery search results" },
  { id: "staff-discovery-search", name: "Authorized staff search results" },
  { id: "notifications", name: "Notifications" },
] as const;
type CredentialView = typeof credentialDesignViews[number]["id"];
export type DiscoveryDesignView = CredentialView | typeof discoveryDesignViews[number]["id"];
const columns = "grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

export function DesignLink({ to, go, children }: { to: DiscoveryDesignView | "discovery" | "credentials"; go: (view: DiscoveryDesignView | "discovery" | "credentials") => void; children: ReactNode }) {
  return <Link href={`#${to}`} className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children}</Link>;
}

export type CatalogItem = { title: string; copy: string; type: "Course" | "Practice" | "Examination"; skills: string[] };
const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function CatalogSearch({ staff = false, items, details }: { staff?: boolean; items: CatalogItem[]; details: (item: CatalogItem) => void }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All types");
  const [unavailable, setUnavailable] = useState(false);
  const words = fold(query.trim()).split(/\s+/u).filter(Boolean);
  const matches = unavailable ? [] : items.filter((item) => (type === "All types" || type === item.type) && words.every((word) => fold(`${item.title} ${item.copy} ${item.type} ${item.skills.join(" ")}`).includes(word)));
  function reset() { setQuery(""); setType("All types"); }
  return <>
    <section className={`${panel} grid gap-4 p-5 @min-[64rem]:p-6`} aria-label="Search scope and filters">
      <div className="flex flex-wrap items-center gap-2"><Tag>Published platform catalogue</Tag><Tag>Sample results</Tag></div>
      <p className="max-w-prose text-muted">Search example descriptions for published platform learning and examinations. Private institution and personal entries are excluded.{staff && " This preview does not check or grant staff access."}</p>
      {staff && <label className="grid max-w-sm gap-2 font-semibold">Access scenario<Select value={unavailable ? "unavailable" : "sample"} onChange={(event) => setUnavailable(event.target.value === "unavailable")}><option value="sample">Illustrate authorized staff view</option><option value="unavailable">Access unavailable</option></Select></label>}
      {!unavailable && <div role="search" aria-label="Published platform catalogue" className="grid items-end gap-3 @min-[64rem]:grid-cols-[minmax(0,1fr)_11rem_auto]">
        <label className="grid gap-2 font-semibold">Search catalogue<Input type="search" placeholder="Try writing or handover" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label className="grid gap-2 font-semibold">Content type<Select value={type} onChange={(event) => setType(event.target.value)}>{["All types", "Course", "Practice", "Examination"].map((item) => <option key={item}>{item}</option>)}</Select></label>
        <Button tone="secondary" onClick={reset}>Clear filters</Button>
      </div>}
    </section>
    {unavailable ? <Card title="Search access unavailable"><p role="status" className="text-muted">No records or result count are shown in this scenario. Switch back to the sample to inspect the design.</p></Card>
      : <section className="grid gap-3" aria-label="Search results">
        <p role="status" className="font-semibold">{matches.length} {matches.length === 1 ? "result" : "results"}</p>
        {!matches.length && <Card title="No matching published information"><p className="text-muted">Try a different phrase or clear the filters. Private items won’t appear here.</p><Button tone="secondary" className="w-fit" onClick={reset}>Reset search</Button></Card>}
        <ul className="grid gap-3 @min-[64rem]:grid-cols-2">{matches.map((item) => <li key={item.title} className={`${panel} grid min-w-0 content-start gap-2 p-5`}>
          <div><Tag>{item.type}</Tag></div><Heading level={3}>{item.title}</Heading><p className="text-muted">{item.copy}</p>
          <Button className="w-fit" tone="quiet" aria-label={`View description: ${item.title}`} onClick={() => details(item)}>View description <span aria-hidden="true">→</span></Button>
        </li>)}</ul>
      </section>}
  </>;
}

export const blankClaim = { source: "Institution", issuer: "", title: "" };
export type ClaimDraft = typeof blankClaim;
export function CredentialDesign({ view, draft, save, go }: { view: CredentialView; draft: ClaimDraft | null; save: (draft: ClaimDraft | null) => void; go: (view: CredentialView | "credentials") => void }) {
  return <>
    <Link href="#credentials" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("credentials"); }}>← Back to Credentials</Link>
    <Heading level={1}>{credentialDesignViews.find(({ id }) => id === view)?.name}</Heading>
    {view === "learner-credential-detail" ? <div className={columns}>
      <Card title="VocaClin course-completion credential">
        <div><Tag caution>Issuance unavailable</Tag></div>
        <Facts rows={[["Issuing authority", "VocaClin"], ["Record", "No credential loaded"], ["Evidence covered", "Course completion only"]]} />
        <p className="text-muted">This is a preview of the detail layout, not proof of course completion, language proficiency or qualification.</p>
      </Card>
      <Card title="Status history"><Heading level={3}>No recorded events</Heading><p className="text-muted">There are no issuance, correction or status events to display. VocaClin issuance and correction remain gated by SPEC-23 and LEG-04.</p><Link href="#learner-credential-claims" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("learner-credential-claims"); }}>See claims from other issuers →</Link></Card>
    </div> : <Claims draft={draft} save={save} />}
  </>;
}

function Claims({ draft, save }: { draft: ClaimDraft | null; save: (draft: ClaimDraft | null) => void }) {
  const [fields, setFields] = useState(draft ?? blankClaim);
  const [feedback, setFeedback] = useState("");
  return <div className={columns}>
    <Card title="Draft an example claim">
      <div><Tag caution>Unverified · not submitted</Tag></div>
      <p className="text-muted">Use fictional details only. This draft stays in the canvas session until reload; it is not sent for verification or linked to an issuer.</p>
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        const issuer = fields.issuer.trim(), title = fields.title.trim();
        if (!issuer || !title) { setFeedback("Enter a fictional issuer and credential title."); (event.currentTarget.elements.namedItem(!issuer ? "issuer" : "credentialTitle") as HTMLInputElement)?.focus(); return; }
        save({ ...fields, issuer, title }); setFeedback("Example draft kept in this preview only.");
      }}>
        <label className="grid gap-2 font-semibold">Issuer type<Select value={fields.source} onChange={(event) => { setFields({ ...fields, source: event.target.value }); setFeedback(""); }}><option>Institution</option><option>External issuer</option></Select></label>
        <label className="grid gap-2 font-semibold">Issuer name<Input name="issuer" required maxLength={80} value={fields.issuer} placeholder="Fictional institution or issuer" onChange={(event) => { setFields({ ...fields, issuer: event.target.value }); setFeedback(""); }} /></label>
        <label className="grid gap-2 font-semibold">Credential title<Input name="credentialTitle" required maxLength={100} value={fields.title} placeholder="Example credential title" onChange={(event) => { setFields({ ...fields, title: event.target.value }); setFeedback(""); }} /></label>
        <div className="flex flex-wrap gap-2"><Button type="submit">Keep example draft</Button><Button tone="secondary" onClick={() => { setFields(blankClaim); save(null); setFeedback("Example draft cleared."); }}>Clear draft</Button></div>
        {feedback && <p role="status" className="text-muted">{feedback}</p>}
      </form>
    </Card>
    <Card title="Issuer and verification">
      {draft && <div className="grid gap-2 rounded-control border border-line bg-canvas p-3 [overflow-wrap:anywhere]"><Tag caution>Unverified draft</Tag><p className="font-semibold">{draft.title}</p><p className="text-muted">{draft.source} · {draft.issuer}</p></div>}
      <p className="text-muted">Only the original issuer has authority over its credential. A learner-entered claim does not verify a record, and VocaClin cannot change or revoke a credential issued elsewhere.</p>
      <Facts rows={[["Supporting documents", "Not collected"], ["Verification", "Unavailable in this preview"]]} />
    </Card>
  </div>;
}

const notificationExamples = [
  { id: "assignment", context: "Learner and institution", type: "Assignment notice", title: "Learning assignment example", copy: "An assignment notice can point to institution learning. The original assignment and access are checked separately." },
  { id: "invitation", context: "Learner and institution", type: "Invitation notice", title: "Institution invitation example", copy: "An invitation notice does not create membership or confirm acceptance." },
  { id: "staff", context: "Staff", type: "Work item notice", title: "Operations handoff example", copy: "A work notice can point to a task without granting access to that task or its protected record." },
] as const;
export type NotificationReadState = Partial<Record<typeof notificationExamples[number]["id"], boolean>>;
export default function Notifications({ read, setRead }: { read: NotificationReadState; setRead: (state: NotificationReadState) => void }) {
  const [context, setContext] = useState("Learner and institution");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const group = notificationExamples.filter((item) => item.context === context);
  const unread = group.filter((item) => !read[item.id]).length;
  const visible = group.filter((item) => !unreadOnly || !read[item.id]);
  return <>
    <div className="grid gap-2"><Heading level={1}>Notifications</Heading><p className="text-muted">Explore sample notices and local read states. No delivery, account access or saved preferences are connected.</p></div>
    <div className={columns}>
      <Card title="Sample inbox">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 gap-2 font-semibold">Example context<Select value={context} onChange={(event) => setContext(event.target.value)}><option>Learner and institution</option><option>Staff</option></Select></label>
          <Button id="unread-notifications-filter" tone={unreadOnly ? "primary" : "secondary"} aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>Unread only</Button>
        </div>
        <p role="status" className="text-muted">{unread} unread · {visible.length} shown</p>
        <ul className="divide-y divide-line border-t border-line">{visible.map((item) => <li key={item.id} className="py-3"><details className="rounded-control bg-canvas">
          <summary className="min-h-11 cursor-pointer rounded-control px-3 py-3 font-semibold">{item.title} <span className="ml-1"><Tag>{read[item.id] ? "Read" : "Unread"}</Tag></span></summary>
          <div className="grid gap-2 px-3 pb-3"><p className="font-semibold">{item.type}</p><p className="text-muted">{item.copy}</p><Button tone="secondary" className="w-fit" aria-label={`Mark ${item.title} as ${read[item.id] ? "unread" : "read"}`} onClick={() => { if (unreadOnly) document.getElementById("unread-notifications-filter")?.focus(); setRead({ ...read, [item.id]: !read[item.id] }); }}>{read[item.id] ? "Mark unread" : "Mark read"}</Button></div>
        </details></li>)}</ul>
        {!visible.length && <p className="text-muted">No unread sample notices in this context.</p>}
      </Card>
      <Card title="Delivery and preferences"><Tag caution>Not connected</Tag><p className="text-muted">Read markers are local to this preview and reset on reload. They are not delivery confirmations or acknowledgements. Production channels, providers and notification preference requirements remain open.</p><Facts rows={[["Live delivery status", "Unavailable"], ["Saved preferences", "Unavailable"]]} /></Card>
    </div>
  </>;
}
