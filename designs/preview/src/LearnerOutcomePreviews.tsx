import { useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select, panel } from "./design-system";
import { Card, Facts, Tag, detailGrid } from "./InstitutionDetails";

export const learnerOutcomeViews = [
  { id: "placement-introduction", name: "Placement introduction, skip and self-report" },
  { id: "placement-progress", name: "Placement progress and results" },
  { id: "learner-results", name: "Results list" },
  { id: "learner-result-detail", name: "Result detail and correction history" },
] as const;
export type LearnerOutcomeView = typeof learnerOutcomeViews[number]["id"];
type Destination = LearnerOutcomeView | "assessment" | "placement" | "goals" | "exam-review";
type Goal = { id: string; name: string };
export type PlacementMemory = { goalId: string; byGoal: Record<string, { skipped?: boolean; selfReport?: string }> };
type PlacementProps = { goals: Goal[]; memory: PlacementMemory; update: (memory: PlacementMemory) => void; go: (view: Destination) => void };
export type ResultEntry = { title: string; source: string; context: "Platform" | "Institution" | "Personal"; status: "Submitted" | "Frozen"; activeSample?: boolean };

function Jump({ to, go, children }: { to: Destination; go: PlacementProps["go"]; children: ReactNode }) {
  return <Link href={`#${to}`} className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children}</Link>;
}

function PageIntro({ title, subtitle, back, backText, go }: { title: string; subtitle: string; back: Destination; backText: string; go: PlacementProps["go"] }) {
  return <header className="grid gap-2">
    <Jump to={back} go={go}><span aria-hidden="true">←</span>{backText}</Jump>
    <Heading level={1}>{title}</Heading>
    <p className="text-base text-muted">{subtitle}</p>
  </header>;
}

function PlacementIntro({ goals, memory, update, go }: PlacementProps) {
  const goal = goals.find(({ id }) => id === memory.goalId);
  const saved = memory.byGoal[memory.goalId]?.selfReport ?? "";
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState(false);
  function store(change: PlacementMemory["byGoal"][string]) {
    if (!goal) return;
    update({ ...memory, byGoal: { ...memory.byGoal, [goal.id]: { ...memory.byGoal[goal.id], ...change } } });
    go("placement-progress");
  }
  return <>
    <PageIntro title="Before placement" subtitle="Placement is optional. You can work toward a learning goal without taking an assessment." go={go} back="placement" backText="Back to Placement" />
    <section className="grid gap-3 rounded-panel bg-ink p-5 text-white @min-[64rem]:p-6">
      <Tag caution>Assessed placement unavailable</Tag>
      <Heading>Choose how to continue</Heading>
      <p className="text-soft-teal">No placement assessment is started here. You can skip it or note your own starting point for a sample goal. Your note is not an assessed level.</p>
    </section>
    <div className={detailGrid}>
      <Card title="Self-report a starting point">
        <label className="grid gap-2 font-semibold">Learning goal<Select value={goal?.id ?? ""} onChange={(event) => {
          const goalId = event.target.value;
          update({ ...memory, goalId }); setDraft(memory.byGoal[goalId]?.selfReport ?? ""); setError(false);
        }}><option value="">Select one of your sample goals</option>{goals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Select></label>
        {goal ? <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          if (!draft.trim()) { setError(true); return; }
          store({ selfReport: draft.trim() });
        }}>
          <label className="grid gap-2 font-semibold">Your starting point<Input required maxLength={120} value={draft} aria-invalid={error || undefined} aria-describedby="starting-point-help" placeholder="Describe your current comfort with English" onChange={(event) => { setDraft(event.target.value); setError(false); }} /></label>
          <p id="starting-point-help" className="text-muted">Use your own words. This note stays in the canvas until reload and does not change evidence or recommendations.</p>
          {error && <p role="alert" className="font-semibold text-ink">Enter a starting point or skip placement.</p>}
          <Button type="submit" className="w-fit">Save self-report in preview</Button>
        </form> : <p className="text-muted">Choose a goal to attach a self-report. <Jump to="goals" go={go}>Manage learning goals</Jump></p>}
      </Card>
      <Card title="Continue without an assessment">
        <p className="text-muted">Skipping doesn’t create a result or prevent you from working toward your goal.</p>
        {goal ? <Button tone="secondary" className="w-fit" onClick={() => store({ skipped: true })}>Skip placement for this goal</Button> : <Jump to="goals" go={go}>Continue to learning goals</Jump>}
        <Jump to="placement-progress" go={go}>View placement status <span aria-hidden="true">→</span></Jump>
      </Card>
    </div>
  </>;
}

function PlacementProgress({ goals, memory, update, go }: PlacementProps) {
  const record = memory.byGoal[memory.goalId];
  return <>
    <PageIntro title="Placement progress and results" subtitle="See what was recorded for your goal. A self-report is separate from assessment evidence." go={go} back="placement-introduction" backText="Back to placement introduction" />
    <div className={detailGrid}>
      <Card title="Assessment status">
        <label className="grid max-w-sm gap-2 font-semibold">Learning goal<Select value={memory.goalId} onChange={(event) => update({ ...memory, goalId: event.target.value })}><option value="">Select one of your sample goals</option>{goals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Select></label>
        <div className="grid gap-3 border-t border-line pt-4" role="status">
          <Tag caution={!record?.skipped}>{record?.skipped ? "Skipped in preview" : "No assessment started"}</Tag>
          <Facts rows={[["Placement area 1", "No assessed result"], ["Placement area 2", "No assessed result"]]} />
          <p className="text-muted">The two planned areas are shown separately. No assessment methods, skill scores, or language levels are available in this preview.</p>
        </div>
      </Card>
      <Card title="Starting point">
        {record?.selfReport ? <><Tag>Self-reported · Not assessed</Tag><p className="break-words font-semibold">{record.selfReport}</p><p className="text-muted">Source: your note for this sample goal. It is not a placement result or progress evidence.</p></> : <p className="text-muted">No self-reported starting point for this selection.</p>}
        <Jump to="placement-introduction" go={go}>{record?.selfReport ? "Edit self-report" : "Go to placement introduction"}</Jump>
      </Card>
    </div>
  </>;
}

function ResultsList({ entries, open, go }: { entries: ResultEntry[]; open: (title: string) => void; go: PlacementProps["go"] }) {
  const [status, setStatus] = useState("All statuses");
  const rows = entries.filter((entry) => status === "All statuses" || entry.status === status);
  return <>
    <PageIntro title="Results" subtitle="Check the status of your sample attempts. Submissions do not count as evaluated results." go={go} back="assessment" backText="Back to Assessment" />
    <Card title="Attempt and result records">
      <label className="grid max-w-xs gap-2 font-semibold">Status<Select value={status} onChange={(event) => setStatus(event.target.value)}>{["All statuses", "Submitted", "Frozen", "Evaluated"].map((option) => <option key={option}>{option}</option>)}</Select></label>
      <p role="status" className="text-muted">{rows.length ? `${rows.length} sample ${rows.length === 1 ? "record" : "records"}` : status === "Evaluated" ? "No evaluated results are available in this preview." : "No sample attempts match this filter."}</p>
      {rows.length > 0 && <ul className="divide-y divide-line border-t border-line">{rows.map((entry) => <li key={entry.title} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="grid min-w-0 gap-1"><Heading level={3}>{entry.title}</Heading><p className="text-muted">{entry.source} · {entry.context}</p><Tag caution={entry.status === "Frozen"}>{entry.status}</Tag></div>
        <Button tone="secondary" aria-label={`View record: ${entry.title}`} onClick={() => open(entry.title)}>View record</Button>
      </li>)}</ul>}
    </Card>
  </>;
}

function ResultDetail({ entry, go }: { entry: ResultEntry | undefined; go: PlacementProps["go"] }) {
  return <>
    <PageIntro title={entry?.title ?? "Result detail"} subtitle="Sample record · No evaluated result" go={go} back="learner-results" backText="Back to Results" />
    <div className={detailGrid}>
      <Card title="Attempt record">
        {entry ? <>
          <Tag caution={entry.status === "Frozen"}>{entry.status}</Tag>
          <Facts rows={[["Assessment source", entry.source], ["Experience", entry.context], ["Evaluation method", "Not available"], ["Rubric version", "No evaluation record"]]} />
          <p className="text-muted">{entry.status === "Frozen" ? "This frozen attempt was not submitted." : "Submission is recorded in the preview only. No score or evaluated feedback is available."}</p>
          {entry.activeSample && <Jump to="exam-review" go={go}>View sample submission</Jump>}
        </> : <p className="text-muted">No sample attempt was selected.</p>}
      </Card>
      <Card title="Correction history">
        <div className="grid gap-2 rounded-control bg-canvas p-3"><p className="font-semibold">No corrections to show</p><p className="text-muted">There is no finalized result to correct. Corrections to finalized results preserve earlier versions; no edit or correction action is available here.</p></div>
      </Card>
    </div>
  </>;
}

export default function LearnerOutcomePreviews({ view, entries, selected, open, ...placement }: PlacementProps & { view: LearnerOutcomeView; entries: ResultEntry[]; selected: string; open: (title: string) => void }) {
  switch (view) {
    case "placement-introduction": return <PlacementIntro {...placement} />;
    case "placement-progress": return <PlacementProgress {...placement} />;
    case "learner-results": return <ResultsList entries={entries} open={open} go={placement.go} />;
    case "learner-result-detail": return <ResultDetail entry={entries.find(({ title }) => title === selected) ?? entries[0]} go={placement.go} />;
  }
}
