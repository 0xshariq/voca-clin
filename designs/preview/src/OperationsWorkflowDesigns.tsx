import { useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select } from "./design-system";
import { Card, Facts, Tag } from "./InstitutionDetails";

export const operationsWorkflowViews = [
  { id: "ops-staff-access", name: "Staff access and permission history", parent: "operations-users", subtitle: "Separate recorded role history from current effective access." },
  { id: "ops-approval-request", name: "Approval request detail", parent: "operations-approvals", subtitle: "Review what was asked for, who can decide, and what has actually been executed." },
  { id: "ops-privileged-request", name: "Privileged learner-data access request", parent: "operations-approvals", subtitle: "Define the minimum scope of a case-based request. A request is not a grant." },
  { id: "ops-emergency-review", name: "Emergency access and retrospective review", parent: "operations-approvals", subtitle: "Distinguish the temporary access record from its independent retrospective review." },
  { id: "ops-audit-records", name: "Read-only audit search and record view", parent: "operations-audit", subtitle: "Search event metadata without exposing underlying records or decision controls." },
  { id: "ops-audit-finding", name: "Audit finding and corrective action", parent: "operations-audit", subtitle: "Track the observation, the proposed correction, and independent verification separately." },
  { id: "ops-safety-intake", name: "Trust & Safety intake", parent: "operations-safety", subtitle: "Distinguish a received report from an investigated case or an enforcement decision." },
  { id: "ops-case-investigation", name: "Case investigation, evidence and enforcement", parent: "operations-safety", subtitle: "Review the case chronology, evidence references and enforcement boundary." },
  { id: "ops-appeal-review", name: "Appeal review", parent: "operations-safety", subtitle: "Read the original decision and appeal separately. Review remains independent." },
  { id: "ops-work-queue", name: "Work queue and task detail", parent: "operations-overview", subtitle: "Scan work by queue and priority, then inspect the selected task and handoff." },
] as const;
export type OperationsWorkflowView = typeof operationsWorkflowViews[number]["id"];
type Go = (view: OperationsWorkflowView) => void;

const split = "grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";
const sampleCase = "TS-DEMO-07";
const accessRef = "PA-DEMO-03";
const approvalRef = "APR-DEMO-03";
const findingRef = "FND-DEMO-02";

function Jump({ to, go, children }: { to: OperationsWorkflowView; go: Go; children: ReactNode }) {
  return <Link href={`#${to}`} className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children} <span aria-hidden="true">→</span></Link>;
}

export function OperationsWorkflowLinks({ active, go }: { active: string; go: Go }) {
  const links = operationsWorkflowViews.filter(({ parent }) => parent === active);
  return links.length > 0 ? <Card title="Workflow designs">
    <div className="flex flex-wrap gap-x-5">{links.map(({ id, name }) => <Jump key={id} to={id} go={go}>{name}</Jump>)}</div>
  </Card> : null;
}

function ChoiceRow({ label, options, value, change }: { label: string; options: readonly string[]; value: string; change: (value: string) => void }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2 border-b border-line pb-3">
    {options.map((option) => <Button key={option} tone={value === option ? "primary" : "secondary"} aria-pressed={value === option} onClick={() => change(option)}>{option}</Button>)}
  </div>;
}

function Milestones({ entries }: { entries: { title: string; status: string; copy: string }[] }) {
  return <ol className="grid gap-4 border-l-2 border-line pl-4">
    {entries.map(({ title, status, copy }, index) => <li key={title} className="grid gap-1">
      <div className="flex flex-wrap items-center gap-2"><span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-soft-teal text-xs font-bold">{index + 1}</span><Heading level={3}>{title}</Heading><Tag>{status}</Tag></div>
      <p className="text-muted">{copy}</p>
    </li>)}
  </ol>;
}

function Note({ children, title }: { children: ReactNode; title: string }) {
  return <div className="grid gap-1.5 rounded-control border border-line bg-canvas p-4"><p className="font-semibold">{title}</p><div className="text-muted">{children}</div></div>;
}

function RecordList({ rows, selected, open, label }: { rows: readonly { id: string; title: string; subtitle: string; badge: string }[]; selected?: string; open: (id: string) => void; label: string }) {
  return rows.length > 0 ? <ul className="grid gap-2" aria-label={label}>{rows.map(({ id, title, subtitle, badge }) => <li key={id}>
    <Button tone="secondary" className={`w-full min-w-0 justify-start gap-3 px-3 py-3 text-left ${id === selected ? "border-brand bg-soft-teal" : ""}`} aria-pressed={id === selected} onClick={() => open(id)}>
      <span className="grid min-w-0 flex-1 gap-1"><span className="break-words font-bold">{title}</span><span className="break-words font-normal text-muted">{id} · {subtitle}</span></span>
      <Tag>{badge}</Tag>
    </Button>
  </li>)}</ul> : <p className="rounded-control bg-canvas p-3 text-muted">No sample records match these filters.</p>;
}

function StaffAccess() {
  const [section, setSection] = useState("Effective access");
  return <div className={split}>
    <Card title="Sample staff record">
      <div className="flex flex-wrap items-center gap-3"><span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-soft-teal font-bold">MA</span><div className="grow"><Heading level={3}>Morgan A.</Heading><p className="text-muted">STAFF-DEMO-04 · Fictional staff identity</p></div><Tag>Read only</Tag></div>
      <ChoiceRow label="Staff access sections" options={["Effective access", "Permission history"]} value={section} change={setSection} />
      {section === "Effective access" ? <Facts rows={[["Recorded role label", "Trust & Safety Officer"], ["Current grants and restrictions", "Not resolved in this design"], ["Expiry", "No current grant verified"], ["Staff MFA", "Required; factor status not loaded"]]} />
        : <Milestones entries={[
          { title: "Role recorded", status: "Historical example", copy: "Shows where the role and its effective date would be recorded. It does not grant a permission." },
          { title: "Access reviewed", status: "No decision loaded", copy: "Prior grant, restriction and expiry records would remain visible here with their own provenance." },
        ]} />}
    </Card>
    <Card title="Permission boundary"><Tag caution>Matrix not finalized</Tag><p className="text-muted">A role label does not resolve effective access. No role change, grant, restriction, offboarding action or session control is available here.</p></Card>
  </div>;
}

function Approval({ go }: { go: Go }) {
  const [state, setState] = useState("Pending");
  const expired = state === "Expired";
  return <div className={split}>
    <Card title="Case-based access request">
      <div className="flex flex-wrap items-center gap-2"><Tag>{approvalRef}</Tag><Tag caution>{state}</Tag></div>
      <label className="grid max-w-xs gap-2 font-semibold">Request state<Select value={state} onChange={(event) => setState(event.target.value)}><option>Pending</option><option>Expired</option></Select></label>
      <Facts rows={[["Requester", "Morgan A. · sample staff record"], ["Related request", accessRef], ["Related case", sampleCase], ["Proposed operation", "View only · minimum necessary scope"]]} />
      <Jump to="ops-privileged-request" go={go}>Inspect the requested scope</Jump>
    </Card>
    <Card title="Decision and execution">
      <Milestones entries={[
        { title: "Request recorded", status: "Example", copy: "This sample shows the request separately from the requested action." },
        { title: "Independent decisions", status: expired ? "Expired" : "Not recorded", copy: "The requester or a conflicted reviewer cannot approve. Sensitive learner-data access requires independent dual approval." },
        { title: "Execution", status: "Not executed", copy: "No qualifying decisions or live grant are present. This design cannot approve, deny or execute." },
      ]} />
    </Card>
  </div>;
}

const operations = ["View", "Modify", "Download", "Export", "Delete"] as const;
function PrivilegedRequest({ go }: { go: Go }) {
  const [operation, setOperation] = useState<string>(operations[0]);
  const [section, setSection] = useState("Request scope");
  return <div className={split}>
    <Card title={`Requested scope · ${accessRef}`}>
      <ChoiceRow label="Access request sections" options={["Request scope", "Review requirements"]} value={section} change={setSection} />
      {section === "Request scope" ? <>
        <Facts rows={[["Documented case", sampleCase], ["Purpose", "Inspect one referenced record for the fictional case"], ["Data category", "Not resolved. No source record loaded."], ["Target and duration", "Not confirmed"]]} />
        <label className="grid max-w-xs gap-2 font-semibold">Operation to inspect<Select value={operation} onChange={(event) => setOperation(event.target.value)}>{operations.map((item) => <option key={item}>{item}</option>)}</Select></label>
        <div role="status"><Note title={`${operation} is a separate operation`}>{operation === "View" ? "Viewing does not grant modification, download, export or deletion." : `A view-only grant would not authorize ${operation.toLowerCase()}.`}</Note></div>
      </> : <Milestones entries={[
        { title: "Verify scope", status: "Incomplete", copy: "The case, category, exact target, operation and required duration must be established." },
        { title: "Obtain independent approvals", status: "Not recorded", copy: "Sensitive access requires dual approval; justification is not permission." },
        { title: "Expiry and audit", status: "No grant", copy: "A real grant would expire automatically and be auditable. No access is activated here." },
      ]} />}
    </Card>
    <Card title="Request only"><Tag caution>No learner data shown</Tag><p className="text-muted">Changing the operation illustrates a different access boundary; it does not edit the linked sample approval or create a request.</p><Jump to="ops-approval-request" go={go}>Open the sample approval record</Jump></Card>
  </div>;
}

function Emergency({ go }: { go: Go }) {
  const [scenario, setScenario] = useState("Expired record");
  return <>
    <section className="grid gap-3 rounded-panel bg-admin p-5 text-white @min-[64rem]:p-6">
      <Tag caution>No active emergency grant</Tag>
      <Heading>Access ends. Review remains.</Heading>
      <p className="max-w-prose text-soft-teal">Emergency access is distinct from ordinary approval. It must be scoped, logged, time-limited and independently reviewed. This design cannot activate or extend it.</p>
    </section>
    <div className={split}>
      <Card title="Emergency access record">
        <label className="grid max-w-xs gap-2 font-semibold">Record state<Select value={scenario} onChange={(event) => setScenario(event.target.value)}><option>Expired record</option><option>No emergency record</option></Select></label>
        {scenario === "Expired record" ? <Facts rows={[["Reference", "EMG-DEMO-01"], ["Access", "Expired example · no operations available"], ["Scope", "Case-specific; no underlying data shown"], ["Notification history", "No live delivery status"]]} /> : <p role="status" className="rounded-control bg-canvas p-3 text-muted">No access event to review.</p>}
      </Card>
      <Card title="Retrospective review">
        <Tag>{scenario === "Expired record" ? "Independent review not recorded" : "Not applicable to this example"}</Tag>
        <p className="text-muted">A review record should distinguish the reason for access, the operations performed, expiry and review findings. No reviewer, outcome or deadline is assumed.</p>
        <Jump to="ops-audit-records" go={go}>Open read-only audit search</Jump>
      </Card>
    </div>
  </>;
}

const events = [
  { id: "EV-DEMO-12", title: "Access request recorded", subtitle: approvalRef, badge: "Access", actor: "Morgan A. · fictional", target: accessRef },
  { id: "EV-DEMO-11", title: "Case note recorded", subtitle: sampleCase, badge: "Case", actor: "Case team · fictional", target: sampleCase },
  { id: "EV-DEMO-10", title: "Review reference missing", subtitle: findingRef, badge: "Finding", actor: "Audit team · fictional", target: findingRef },
];

function AuditSearch({ go }: { go: Go }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All sample events");
  const [selection, setSelection] = useState(events[0].id);
  const matches = events.filter((row) => (filter === "All sample events" || filter === row.badge) && Object.values(row).join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const selected = matches.find(({ id }) => id === selection) ?? matches[0];
  return <div className={split}>
    <Card title="Search sample audit events">
      <div className="grid gap-2 @min-[64rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <label className="grid min-w-0 gap-1 font-semibold">Search event metadata<Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Event, actor or reference" /></label>
        <label className="grid min-w-0 gap-1 font-semibold">Event type<Select value={filter} onChange={(event) => setFilter(event.target.value)}>{["All sample events", ...events.map(({ badge }) => badge)].map((item) => <option key={item}>{item}</option>)}</Select></label>
      </div>
      <p role="status" className="text-muted">{matches.length} sample {matches.length === 1 ? "event" : "events"}</p>
      <RecordList rows={matches} selected={selected?.id} open={setSelection} label="Matching audit events" />
    </Card>
    <Card title="Event record">
      <Tag>Auditor · Read only</Tag>
      {selected ? <><Heading level={3}>{selected.title}</Heading><Facts rows={[["Event ID", selected.id], ["Recorded actor", selected.actor], ["Target reference", selected.target]]} />
        {selected.badge === "Finding" && <Jump to="ops-audit-finding" go={go}>Inspect related finding</Jump>}
      </> : <p className="text-muted">No matching event is selected.</p>}
      <Note title="Metadata is not underlying access">No edits, deletion, data export, approvals or private record access are available here.</Note>
    </Card>
  </div>;
}

function AuditFinding({ go }: { go: Go }) {
  const [stage, setStage] = useState("Observation");
  const copy: Record<string, string> = {
    Observation: "The example event has no linked review reference. A missing reference does not establish that a review failed or did not take place.",
    "Corrective action": "Proposed follow-up: reconcile the event reference with the owning record. No owner, due date or completion is recorded in this example.",
    Verification: "An independent reviewer would verify the evidence before closure. No verification decision is recorded, and the audit event stays unchanged.",
  };
  return <div className={split}>
    <Card title="Review reference missing">
      <div className="flex flex-wrap gap-2"><Tag>{findingRef}</Tag><Tag caution>Open example</Tag></div>
      <ChoiceRow label="Finding stages" options={Object.keys(copy)} value={stage} change={setStage} />
      <Heading level={3}>{stage}</Heading><p className="text-muted">{copy[stage]}</p>
      <Jump to="ops-audit-records" go={go}>Return to event search</Jump>
    </Card>
    <Card title="Traceability">
      <Facts rows={[["Source event", "EV-DEMO-10"], ["Corrective action", "Proposed; not completed"], ["Independent verification", "Not recorded"]]} />
      <p className="text-muted">Tracking a finding does not change, seal or delete the underlying audit entry.</p>
    </Card>
  </div>;
}

const reports = [
  { id: "RPT-DEMO-09", title: "Assessment integrity concern", subtitle: "Sample institution report", badge: "Case linked", summary: "A concern was reported about an assessment session. It is an allegation, not a finding.", caseRef: sampleCase },
  { id: "RPT-DEMO-08", title: "Content concern", subtitle: "Reporter details withheld", badge: "No case linked", summary: "A concern about learning material was received in this fictional example. No author, evidence or decision is visible.", caseRef: "" },
];
function SafetyIntake({ go }: { go: Go }) {
  const [source, setSource] = useState("All reports");
  const [id, setId] = useState(reports[0].id);
  const rows = reports.filter((item) => source === "All reports" || item.badge === source);
  const report = rows.find((item) => item.id === id) ?? rows[0];
  return <div className={split}>
    <Card title="Received reports">
      <label className="grid max-w-xs gap-2 font-semibold">Case linkage<Select value={source} onChange={(event) => setSource(event.target.value)}>{["All reports", ...reports.map(({ badge }) => badge)].map((item) => <option key={item}>{item}</option>)}</Select></label>
      <p role="status" className="text-muted">{rows.length} fictional {rows.length === 1 ? "report" : "reports"}</p>
      <RecordList rows={rows} selected={report?.id} open={setId} label="Fictional reports" />
    </Card>
    <Card title="Intake summary">
      <Tag>Internal intake layout</Tag><Heading level={3}>{report.title}</Heading><p className="text-muted">{report.summary}</p>
      {report.caseRef ? <Jump to="ops-case-investigation" go={go}>Open case {report.caseRef}</Jump> : <Note title="No case linked">Case creation and reporter contact are unavailable.</Note>}
      <p className="text-muted">This is not a public reporting form. No categorization policy, anonymity guarantee, SLA or automatic escalation is implied.</p>
    </Card>
  </div>;
}

function Investigation({ go }: { go: Go }) {
  const [tab, setTab] = useState("Chronology");
  return <div className={split}>
    <Card title="Assessment integrity concern">
      <div className="flex flex-wrap gap-2"><Tag>{sampleCase}</Tag><Tag>Case record</Tag></div>
      <ChoiceRow label="Case investigation sections" options={["Chronology", "Evidence", "Enforcement"]} value={tab} change={setTab} />
      {tab === "Chronology" ? <Milestones entries={[
        { title: "Report linked", status: "RPT-DEMO-09", copy: "The report is retained as an allegation." },
        { title: "Evidence reference recorded", status: "Restricted", copy: "The reference is visible, but the item it points to is not loaded." },
        { title: "Prior decision referenced", status: "Read only", copy: "The original decision stays in case history while an appeal is reviewed separately." },
      ]} /> : tab === "Evidence" ? <><Facts rows={[["Evidence reference", "EVD-DEMO-01 · session record"], ["Content access", "Not granted"], ["Download or export", "Unavailable"]]} /><Jump to="ops-privileged-request" go={go}>Inspect a case-scoped access request</Jump></>
        : <><Note title="Decision history, not an enforcement control">Any authorized action must be carried out by the owning product module. This screen does not issue warnings or change access.</Note><Jump to="ops-appeal-review" go={go}>Open the related appeal</Jump></>}
    </Card>
    <Card title="Case boundaries"><Facts rows={[["Reporter", "Fictional institution source"], ["Subject", "Masked"], ["External communication", "No message composed or sent"]]} /><Jump to="ops-safety-intake" go={go}>Return to report intake</Jump></Card>
  </div>;
}

function Appeal({ go }: { go: Go }) {
  const [section, setSection] = useState("Appeal record");
  return <div className={split}>
    <Card title="Appeal · APL-DEMO-01">
      <div className="flex flex-wrap gap-2"><Tag>{sampleCase}</Tag><Tag caution>No appeal decision</Tag></div>
      <ChoiceRow label="Appeal sections" options={["Appeal record", "Original decision"]} value={section} change={setSection} />
      {section === "Appeal record" ? <Facts rows={[["Appeal issue", "Challenges the basis of the sample decision"], ["Appellant evidence", "Not loaded"], ["Independent reviewer", "Not assigned in this design"]]} />
        : <Facts rows={[["Original decision reference", "DEC-DEMO-06"], ["Source", "Trust & Safety case history"], ["Effect on original decision", "No change in this canvas"]]} />}
      <Jump to="ops-case-investigation" go={go}>Open linked investigation</Jump>
    </Card>
    <Card title="Independent review">
      <Note title="The original decision is retained">Appeal review must be independent. No outcome, reversal, enforcement change or communication is recorded here.</Note>
      <p className="text-muted">The appeal record and original decision are separate. Reviewing one does not grant access to private evidence.</p>
    </Card>
  </div>;
}

const tasks = [
  { id: "TASK-DEMO-06", title: "Reconcile audit review reference", subtitle: "Assigned queue", badge: "P1", detail: "Check the event reference against the owning record.", destination: "ops-audit-finding" },
  { id: "TASK-DEMO-05", title: "Check intake linkage", subtitle: "Shared queue", badge: "P2", detail: "Inspect which fictional report has a linked case.", destination: "ops-safety-intake" },
  { id: "TASK-DEMO-04", title: "Review approval handoff", subtitle: "Shared queue", badge: "P3", detail: "Read the decision and execution states separately.", destination: "ops-approval-request" },
] as const satisfies readonly { id: string; title: string; subtitle: string; badge: string; detail: string; destination: OperationsWorkflowView }[];

function WorkQueue({ go }: { go: Go }) {
  const [queue, setQueue] = useState("All work");
  const [priority, setPriority] = useState("All priorities");
  const [id, setId] = useState<string>(tasks[0].id);
  const rows = tasks.filter((item) => (queue === "All work" || queue === item.subtitle) && (priority === "All priorities" || priority === item.badge));
  const task = rows.find((item) => item.id === id) ?? rows[0];
  return <div className={split}>
    <Card title="Operational work">
      <ChoiceRow label="Task queues" options={["All work", "Assigned queue", "Shared queue"]} value={queue} change={setQueue} />
      <label className="grid max-w-xs gap-2 font-semibold">Priority<Select value={priority} onChange={(event) => setPriority(event.target.value)}>{["All priorities", "P0", "P1", "P2", "P3"].map((item) => <option key={item}>{item}</option>)}</Select></label>
      <p role="status" className="text-muted">{rows.length} sample {rows.length === 1 ? "task" : "tasks"}</p><RecordList rows={rows} selected={task?.id} open={setId} label="Sample tasks" />
    </Card>
    <Card title="Task detail">
      {task ? <><Tag>{task.badge} · sample priority</Tag><Heading level={3}>{task.title}</Heading><p className="text-muted">{task.detail}</p><Facts rows={[["Queue", task.subtitle], ["Handoff", "Not recorded"], ["Due date", "Not set in the design"]]} /><Jump to={task.destination} go={go}>Open related workflow</Jump></> : <p className="text-muted">No task to display for this selection.</p>}
      <p className="text-muted">Priorities do not imply response targets. No reassignment, escalation or notifications occur here.</p>
    </Card>
  </div>;
}

export default function OperationsWorkflowDesign({ view, go }: { view: OperationsWorkflowView; go: Go }) {
  switch (view) {
    case "ops-staff-access": return <StaffAccess />;
    case "ops-approval-request": return <Approval go={go} />;
    case "ops-privileged-request": return <PrivilegedRequest go={go} />;
    case "ops-emergency-review": return <Emergency go={go} />;
    case "ops-audit-records": return <AuditSearch go={go} />;
    case "ops-audit-finding": return <AuditFinding go={go} />;
    case "ops-safety-intake": return <SafetyIntake go={go} />;
    case "ops-case-investigation": return <Investigation go={go} />;
    case "ops-appeal-review": return <Appeal go={go} />;
    case "ops-work-queue": return <WorkQueue go={go} />;
  }
}
