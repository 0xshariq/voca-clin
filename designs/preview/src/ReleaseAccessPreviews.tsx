import { useState, type ReactNode } from "react";
import { Button, Heading, Link, Select, panel } from "./design-system";
import { Card, Facts, Tag, detailGrid } from "./InstitutionDetails";

export const evaluatorViews = [
  { id: "evaluation-queue", name: "Evaluation queue", parent: "institution-examinations" },
  { id: "rubric-marking", name: "Rubric marking", parent: "institution-examinations" },
] as const;
export const learnerAccessViews = [
  { id: "learning-path", name: "Learning path and prerequisites", section: "Learning" },
  { id: "privacy-requests", name: "Privacy, consent and data requests", section: undefined },
  { id: "media-playback", name: "Authorized media playback", section: "Library" },
] as const;
export type EvaluatorView = typeof evaluatorViews[number]["id"];
export type LearnerAccessView = typeof learnerAccessViews[number]["id"];
type Destination = EvaluatorView | LearnerAccessView | "goals" | "progress" | "settings" | "library";
type Go = (view: Destination) => void;

function Navigate({ to, go, children }: { to: Destination; go: Go; children: ReactNode }) {
  return <Link href={`#${to}`} className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children}</Link>;
}

function Intro({ title, copy, back, label, go }: { title: string; copy: string; back: Destination; label: string; go: Go }) {
  return <header className="grid gap-2">
    <Navigate to={back} go={go}><span aria-hidden="true">←</span>{label}</Navigate>
    <Heading level={1}>{title}</Heading><p className="text-base text-muted">{copy}</p>
  </header>;
}

const evaluationSamples = [
  { id: "sample-a", reference: "Example submission A", title: "Clinical Handover Examination", version: "Version 2" },
  { id: "sample-b", reference: "Example submission B", title: "Clinical Handover Examination", version: "Version 1" },
];
const evaluationScenarios = [
  { id: "sample", label: "Fictional queue layout" },
  { id: "empty", label: "No assigned submissions" },
  { id: "unconfirmed", label: "Evaluator access not confirmed" },
  { id: "withdrawn", label: "Evaluator access withdrawn" },
] as const;
export type EvaluationScenario = typeof evaluationScenarios[number]["id"];

export function EvaluationPreview({ view, scenario, changeScenario, selected, open, go }: {
  view: EvaluatorView; scenario: EvaluationScenario; changeScenario: (value: EvaluationScenario) => void;
  selected: string; open: (id: string) => void; go: Go;
}) {
  const [version, setVersion] = useState("All versions");
  const queue = view === "evaluation-queue";
  const record = evaluationSamples.find(({ id }) => id === selected) ?? evaluationSamples[0];
  const rows = evaluationSamples.filter((item) => version === "All versions" || item.version === version);
  return <div className={detailGrid}>
    <Card title={queue ? "Assigned submissions" : "Submission and rubric"}>
      {!queue && <Navigate to="evaluation-queue" go={go}><span aria-hidden="true">←</span>Back to evaluation queue</Navigate>}
      <label className="grid max-w-sm gap-2 font-semibold">Evaluator preview scenario
        <Select value={scenario} onChange={(event) => changeScenario(event.target.value as EvaluationScenario)}>{evaluationScenarios.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</Select>
      </label>
      {scenario !== "sample" ? <div role="status" className="grid gap-2 rounded-control bg-canvas p-4">
        <Tag caution={scenario !== "empty"}>{evaluationScenarios.find(({ id }) => id === scenario)?.label}</Tag>
        <p className="text-muted">{scenario === "empty" ? "There is no assigned submission to open or mark." : "Submissions, responses and rubric details are hidden. Nothing was reassigned or changed."}</p>
      </div> : queue ? <>
        <label className="grid max-w-sm gap-2 font-semibold">Examination version<Select value={version} onChange={(event) => setVersion(event.target.value)}>{["All versions", ...evaluationSamples.map((item) => item.version)].map((item) => <option key={item}>{item}</option>)}</Select></label>
        <p role="status" className="text-muted">{rows.length} fictional {rows.length === 1 ? "submission" : "submissions"} · no learner data</p>
        <ul className="divide-y divide-line border-t border-line">{rows.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div><Heading level={3}>{item.reference}</Heading><p className="mt-1 text-muted">{item.title} · {item.version}</p></div><Button tone="secondary" aria-label={`Inspect layout for ${item.reference}`} onClick={() => open(item.id)}>Inspect layout</Button></li>)}</ul>
      </> : <>
        <Heading level={3}>{record.reference}</Heading>
        <Facts rows={[["Examination", record.title], ["Attempt’s examination version", record.version], ["Pinned rubric version", "Not available"], ["Method and evaluator", "No evaluation record"]]} />
        <dl className="grid gap-3 border-t border-line pt-3">{[
          ["Learner response", "No learner response is loaded."],
          ["Criterion marking", "An approved, versioned rubric is required. No criteria or scoring scale are defined here."],
          ["Feedback and finalization", "No feedback can be saved or published. Required evaluation must be complete before a result is finalized."],
        ].map(([label, copy]) => <div className="grid gap-1 rounded-control bg-canvas p-3" key={label}><dt className="font-semibold">{label}</dt><dd className="text-muted">{copy}</dd></div>)}</dl>
      </>}
    </Card>
    <Card title="Manual evaluation unavailable">
      <Tag caution>Design preview only</Tag>
      <p className="text-muted">Evaluator qualification and permissions are not approved for this workflow. Preview navigation does not grant access, reveal learner responses, assign work or submit marks.</p>
    </Card>
  </div>;
}

export type PathGoal = { id: string; name: string; linkedLearning?: string; linkedEvidence?: string; evidenceAvailable: boolean };
function LearningPath({ goals, go }: { goals: PathGoal[]; go: Go }) {
  const [goalId, setGoalId] = useState(goals.find(({ linkedLearning }) => linkedLearning)?.id ?? "");
  const selected = goals.find(({ id }) => id === goalId);
  return <>
    <Intro title="Learning path" copy="See how your goal and linked learning inform a suggested next step." back="goals" label="Back to Learning Goals" go={go} />
    <div className={detailGrid}>
      <Card title="Goal context">
        <label className="grid max-w-lg gap-2 font-semibold">Learning goal<Select value={goalId} onChange={(event) => setGoalId(event.target.value)}><option value="">Choose a sample goal</option>{goals.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Select></label>
        {selected ? <Facts rows={[["Linked learning", selected.linkedLearning ?? "No learning linked"], ["Linked evidence", selected.evidenceAvailable && selected.linkedEvidence ? selected.linkedEvidence : selected.linkedEvidence ? "Linked source not verified" : "No evidence linked"]]} /> : <p className="text-muted">Choose a goal to review its linked learning and evidence.</p>}
        {selected && selected.linkedLearning ? <div className="grid gap-2 rounded-control bg-soft-teal p-4"><p className="font-semibold">Why this learning is shown</p><p>You linked it to this goal. That link provides context, but does not prove eligibility or establish a required sequence.</p></div> : null}
        <Navigate to="goals" go={go}>Manage goal links <span aria-hidden="true">→</span></Navigate>
      </Card>
      <Card title="Next step and prerequisites">
        <div role="status" className="grid gap-2">
          <Tag caution>Recommendation unavailable</Tag>
          <p className="text-muted">{!selected ? "Select a goal first." : !selected.linkedLearning ? "No learning is linked to this goal." : "Exact curriculum prerequisites and current access cannot be verified here."}</p>
        </div>
        <p className="text-muted">Lesson order alone does not establish a prerequisite. Linked evidence is not a proficiency estimate or proof that this goal is complete.</p>
        <Navigate to="progress" go={go}>Review recorded progress</Navigate>
      </Card>
    </div>
  </>;
}

const requests = [
  { name: "Access or export", copy: "A data access or export request is separate from viewing your profile. No export is generated here." },
  { name: "Correction", copy: "This preview does not send correction requests or change personal records." },
  { name: "Deletion", copy: "This preview does not request or perform deletion. No retention period or processing date is assumed." },
];
function PrivacyRequests({ go }: { go: Go }) {
  const [section, setSection] = useState("Consent");
  const [request, setRequest] = useState(requests[0].name);
  return <>
    <Intro title="Privacy, consent and data requests" copy="Review what’s private, and what the prototype can and can’t change." back="settings" label="Back to Profile & Settings" go={go} />
    <div className={detailGrid}>
      <div className={`${panel} grid gap-4 p-5`}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Privacy sections">{["Consent", "Data requests"].map((name) => <Button key={name} tone={section === name ? "primary" : "secondary"} aria-pressed={section === name} onClick={() => setSection(name)}>{name}</Button>)}</div>
        {section === "Consent" ? <section className="grid gap-3">
          <Heading>Consent and history</Heading>
          <Tag caution>No optional controls available</Tag>
          <Facts rows={[["Recording and transcript processing", "Not enabled in this preview"], ["Optional AI processing", "Not enabled in this preview"], ["Consent history", "No live decisions loaded"]]} />
          <p className="text-muted">Consent and withdrawal apply to a specific purpose and data category. No grant or withdrawal is recorded in this canvas.</p>
        </section> : <section className="grid gap-3">
          <Heading>Data request preview</Heading>
          <label className="grid max-w-sm gap-2 font-semibold">Request type<Select value={request} onChange={(event) => setRequest(event.target.value)}>{requests.map(({ name }) => <option key={name}>{name}</option>)}</Select></label>
          <div className="grid gap-2 rounded-control bg-canvas p-3" role="status"><Tag caution>Submission unavailable</Tag><p className="text-muted">{requests.find(({ name }) => name === request)?.copy}</p></div>
          <p className="text-muted">No identity details, files or request text are collected.</p>
        </section>}
      </div>
      <Card title="Personal and institution data">
        <p className="text-muted">Personal learning is private by default. Institutions may access only assigned or otherwise explicitly authorized data. Membership alone does not share personal activity.</p>
        <p className="text-muted">This is a design preview, not a complete privacy notice or request channel.</p>
      </Card>
    </div>
  </>;
}

const playbackStates = [
  { id: "not-ready", label: "Delivery not approved", note: "Media delivery is not connected. No playable file is loaded." },
  { id: "missing", label: "Exact media version unavailable", note: "The required version cannot be loaded. The preview does not substitute another version." },
  { id: "withdrawn", label: "Access withdrawn", note: "Playback controls and media details are unavailable after access is withdrawn. No progress is deleted." },
] as const;
function MediaPlayback({ go }: { go: Go }) {
  const [scenario, setScenario] = useState<string>(playbackStates[0].id);
  const state = playbackStates.find(({ id }) => id === scenario) ?? playbackStates[0];
  return <>
    <Intro title="Authorized media playback" copy="Preview what happens when the required media version cannot be played." back="library" label="Back to Library" go={go} />
    <div className={detailGrid}>
      <Card title="Playback preview">
        <label className="grid max-w-sm gap-2 font-semibold">Playback scenario<Select value={scenario} onChange={(event) => setScenario(event.target.value)}>{playbackStates.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</Select></label>
        <div className="grid justify-items-center gap-3 rounded-panel bg-ink p-6 text-center text-white" role="status">
          <span className="grid size-12 place-items-center rounded-action bg-soft-teal text-ink"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2" /></svg></span>
          <Heading level={3}>Playback unavailable</Heading>
          <p className="max-w-prose text-soft-teal">{state.note}</p>
        </div>
      </Card>
      <Card title="Continue without media">
        <p className="text-muted">No transcript or captions are loaded for this media version. The Library has separate text materials, not substitutes for media required by a lesson or exam.</p>
        <Navigate to="library" go={go}>Browse Library materials <span aria-hidden="true">→</span></Navigate>
      </Card>
    </div>
  </>;
}

export function LearnerAccessPreview({ view, go, goals }: { view: LearnerAccessView; go: Go; goals: PathGoal[] }) {
  switch (view) {
    case "learning-path": return <LearningPath goals={goals} go={go} />;
    case "privacy-requests": return <PrivacyRequests go={go} />;
    case "media-playback": return <MediaPlayback go={go} />;
  }
}
