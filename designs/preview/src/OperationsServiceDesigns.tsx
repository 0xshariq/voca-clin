import { useState, type ReactNode } from "react";
import { Button, Heading, Link, Select, panel } from "./design-system";
import { Card, Facts, Tag } from "./InstitutionDetails";

export const operationsServiceViews = [
  { id: "ops-incident-detail", name: "Incident detail", parent: "operations-overview", subtitle: "Keep reported impact, chronological updates and follow-up work distinct." },
  { id: "ops-release-readiness", name: "Change and release readiness/history", parent: "operations-overview", subtitle: "Review readiness evidence separately from release decisions and deployment history." },
  { id: "ops-monitoring-results", name: "Activity monitoring results", parent: "operations-activity", subtitle: "Inspect operational source states without mistaking missing telemetry for a healthy service." },
  { id: "ops-aggregate-report", name: "Aggregate analytics and report detail", parent: "operations-analytics", subtitle: "Read aggregate trends with their denominator, reporting period and source limitations." },
  { id: "ops-platform-config", name: "Platform configuration", parent: "operations-overview", subtitle: "See which decisions are recorded and which settings remain unconfirmed." },
] as const;
export type OperationsServiceView = typeof operationsServiceViews[number]["id"];
export type ServiceDestination = OperationsServiceView | "ops-work-queue";
type Go = (view: ServiceDestination) => void;
const columns = "grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";

function Jump({ to, go, children }: { to: ServiceDestination; go: Go; children: ReactNode }) {
  return <Link href={`#${to}`} className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children} <span aria-hidden="true">→</span></Link>;
}

export function OperationsServiceLinks({ active, go }: { active: string; go: Go }) {
  const links = operationsServiceViews.filter(({ parent }) => parent === active);
  return links.length ? <Card title="Service and reporting designs"><div className="flex flex-wrap gap-x-5">{links.map(({ id, name }) => <Jump key={id} to={id} go={go}>{name}</Jump>)}</div></Card> : null;
}

function Sections({ label, names, active, set }: { label: string; names: string[]; active: string; set: (value: string) => void }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2 border-b border-line pb-3">{names.map((name) => <Button key={name} tone={active === name ? "primary" : "secondary"} aria-pressed={active === name} onClick={() => set(name)}>{name}</Button>)}</div>;
}

function Incident({ go }: { go: Go }) {
  const [tab, setTab] = useState("Timeline");
  return <>
    <section className="grid gap-2 rounded-panel bg-admin p-5 text-white @min-[64rem]:p-6">
      <div className="flex flex-wrap gap-2"><Tag>INC-DEMO-04</Tag><Tag caution>Impact unconfirmed</Tag></div>
      <Heading>Learning activity delivery issue</Heading>
      <p className="max-w-prose text-soft-teal">Fictional record of a delivery concern. No current outage, severity, affected-user count or restoration estimate is claimed.</p>
    </section>
    <div className={columns}>
      <Card title="Incident record">
        <Sections label="Incident sections" names={["Timeline", "Follow-up"]} active={tab} set={setTab} />
        {tab === "Timeline" ? <ol className="grid gap-4 border-l-2 border-line pl-4">{[
          ["09:20 UTC", "Concern recorded", "Reported difficulty opening a learning activity. Reported impact has not been verified."],
          ["09:40 UTC", "Scope check noted", "The example lacks a confirmed link to an affected version. Investigation remains open in this record."],
        ].map(([time, name, copy]) => <li key={time}><p className="font-semibold text-brand">{time} · sample</p><Heading level={3}>{name}</Heading><p className="mt-1 text-muted">{copy}</p></li>)}</ol>
          : <><Heading level={3}>Identify the affected version</Heading><p className="text-muted">Example follow-up: reconcile the delivery record before describing impact or closing the incident.</p><Facts rows={[["Mitigation", "Not recorded"], ["Corrective action", "Proposed only"], ["Resolution", "Not confirmed"]]} /><Jump to="ops-work-queue" go={go}>Browse the separate work queue</Jump></>}
      </Card>
      <Card title="Impact and communications"><Facts rows={[["Affected area", "Learning delivery · reported"], ["Service status", "Not connected"], ["External updates", "No message sent"]]} /><p className="text-muted">The timeline is not a public status page. No operations, alerts or legal notifications are triggered.</p><Jump to="ops-monitoring-results" go={go}>Inspect monitoring source states</Jump></Card>
    </div>
  </>;
}

function Release({ go }: { go: Go }) {
  const [tab, setTab] = useState("Readiness");
  return <div className={columns}>
    <Card title="Learning delivery change">
      <div className="flex flex-wrap gap-2"><Tag>CHG-DEMO-02</Tag><Tag caution>No release decision</Tag></div>
      <Sections label="Change record sections" names={["Readiness", "Deployment history"]} active={tab} set={setTab} />
      {tab === "Readiness" ? <ul className="grid gap-2">{[
        ["Scope", "Example recorded", "Exact content-version handling for learning delivery."],
        ["Verification evidence", "Not attached", "No quality or production readiness sign-off is loaded."],
        ["Rollback and mitigation", "Not confirmed", "No validated procedure or rollback decision is recorded."],
      ].map(([name, status, copy]) => <li key={name} className="grid gap-2 rounded-control border border-line bg-canvas p-3"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{name}</p><Tag caution={status !== "Example recorded"}>{status}</Tag></div><p className="text-muted">{copy}</p></li>)}</ul>
        : <><Heading level={3}>No deployment events</Heading><p className="text-muted">A change proposal is not a deployed release. This example has no environment, deployed version, result or rollback event to show.</p></>}
    </Card>
    <Card title="Release boundary"><Facts rows={[["Readiness sign-off", "Not recorded"], ["Deployment", "Not executed"], ["Rollback", "Not initiated"]]} /><p className="text-muted">Viewing this record does not schedule, approve or execute a release.</p><Jump to="ops-incident-detail" go={go}>Open the separate incident design</Jump></Card>
  </div>;
}

const sources = [
  { name: "Learning delivery events", state: "Not connected", detail: "No event stream connected. Activity and error counts are not available." },
  { name: "Background job results", state: "Not connected", detail: "No worker outcome feed connected. A missing feed does not imply successful jobs." },
  { name: "Media availability signals", state: "Approval pending", detail: "Media delivery is gated. There is no verified playback or availability signal." },
];
function Monitoring({ go }: { go: Go }) {
  const [filter, setFilter] = useState("All source states");
  const rows = sources.filter((item) => filter === "All source states" || item.state === filter);
  return <div className={columns}>
    <Card title="Operational signal sources">
      <label className="grid max-w-xs gap-2 font-semibold">Source state<Select value={filter} onChange={(event) => setFilter(event.target.value)}>{["All source states", "Not connected", "Approval pending"].map((item) => <option key={item}>{item}</option>)}</Select></label>
      <p role="status" className="text-muted">{rows.length} example {rows.length === 1 ? "source" : "sources"}</p>
      <ul className="divide-y divide-line border-t border-line">{rows.map((item) => <li key={item.name} className="grid gap-2 py-4"><div className="flex flex-wrap justify-between gap-2"><Heading level={3}>{item.name}</Heading><Tag caution>{item.state}</Tag></div><p className="text-muted">{item.detail}</p></li>)}</ul>
    </Card>
    <Card title="What’s not measured"><Tag caution>No live telemetry</Tag><p className="text-muted">No active sessions, uptime, anomalies, learner-level activity or service-health conclusions are shown. No signal is treated as zero or healthy.</p><Jump to="ops-incident-detail" go={go}>View incident record structure</Jump></Card>
  </div>;
}

const aggregates = [
  { period: "Example period A", completed: 18, started: 30 },
  { period: "Example period B", completed: 24, started: 32 },
];
function Analytics() {
  const [period, setPeriod] = useState("Both example periods");
  const rows = aggregates.filter((item) => period === "Both example periods" || item.period === period);
  const completed = rows.reduce((sum, item) => sum + item.completed, 0);
  const total = rows.reduce((sum, item) => sum + item.started, 0);
  return <>
    <Card title="Course activity · illustrative data">
      <div className="flex flex-wrap items-end justify-between gap-3"><label className="grid w-full max-w-xs gap-2 font-semibold">Example reporting period<Select value={period} onChange={(event) => setPeriod(event.target.value)}>{["Both example periods", ...aggregates.map((item) => item.period)].map((item) => <option key={item}>{item}</option>)}</Select></label><Tag>Fictional aggregate</Tag></div>
      <dl className="grid gap-3 @min-[64rem]:grid-cols-3" aria-live="polite">{[["Course activity records", total], ["Marked complete", completed], ["Not marked complete", total - completed]].map(([label, value]) => <div key={label} className="flex flex-col-reverse gap-1 rounded-control border border-line bg-canvas p-4"><dt className="text-muted">{label}</dt><dd className="font-heading text-2xl font-extrabold">{value}</dd></div>)}</dl>
    </Card>
    <div className={columns}>
      <Card title="Completed records by period">
        <ul className="grid gap-4">{rows.map((row) => <li className="grid gap-2" key={row.period}><div className="flex flex-wrap justify-between gap-2 font-semibold"><span>{row.period}</span><span>{row.completed} of {row.started}</span></div><svg aria-hidden="true" className="h-2 w-full rounded-full bg-line"><rect height="100%" width={`${row.completed / row.started * 100}%`} fill="var(--color-brand)" /></svg></li>)}</ul>
        <p className="text-muted">Bars use all example course activity records in each period as their denominator.</p>
      </Card>
      <Card title="Metric and access notes"><Facts rows={[["Unit counted", "Course activity records, not learners"], ["Source", "Fictional figures; no approved live definition loaded"], ["Export and scheduling", "Unavailable"]]} /><p className="text-muted">Activity counts are not skill scores, language growth or proficiency measures.</p></Card>
    </div>
  </>;
}

const config = {
  "Identity and sessions": [["Staff MFA", "Required by Release 1"], ["Learner session limits", "30 minutes inactive / 30 days absolute"], ["Staff session limits", "15 minutes inactive / 12 hours absolute"], ["Warning lead time", "Not specified"]],
  "Notifications and delivery": [["Notification channels and providers", "Decision open"], ["Media provider and delivery policy", "Approval pending"], ["Secrets", "Not displayed"]],
  "Commercial and permissions": [["Commercial plans and seat caps", "Not set"], ["Staff permission matrix", "Not finalized"], ["Protected setting changes", "Unavailable"]],
} satisfies Record<string, [string, string][]>;
function Configuration() {
  const [area, setArea] = useState<keyof typeof config>("Identity and sessions");
  return <div className={columns}>
    <Card title="Configuration areas">
      <label className="grid max-w-sm gap-2 font-semibold">Area<Select value={area} onChange={(event) => setArea(event.target.value as keyof typeof config)}>{Object.keys(config).map((item) => <option key={item}>{item}</option>)}</Select></label>
      <section className={`${panel} grid gap-3 p-4`}><Heading level={3}>{area}</Heading><Facts rows={config[area]} /></section>
    </Card>
    <Card title="Decision reference"><Tag>Read only</Tag><p className="text-muted">These are scope decisions, not values read from a deployed environment. An unconfirmed decision is not a default setting.</p><p className="text-muted">No editing, secrets, environment values, feature activation or bypass controls are exposed.</p></Card>
  </div>;
}

export default function OperationsServiceDesign({ view, go }: { view: OperationsServiceView; go: Go }) {
  switch (view) {
    case "ops-incident-detail": return <Incident go={go} />;
    case "ops-release-readiness": return <Release go={go} />;
    case "ops-monitoring-results": return <Monitoring go={go} />;
    case "ops-aggregate-report": return <Analytics />;
    case "ops-platform-config": return <Configuration />;
  }
}
