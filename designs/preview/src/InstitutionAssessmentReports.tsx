import { useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select, panel } from "./design-system";
import { Card, Facts, Tag, cohort, detailGrid, institutionResources } from "./InstitutionDetails";
import type { InstitutionDestination } from "./WorkspaceCorrections";

export const institutionAssessmentViews = [
  { id: "institution-exam-builder", name: "Private examination builder", parent: "institution-examinations" },
  { id: "institution-exam-delivery", name: "Private examination delivery", parent: "institution-examinations" },
  { id: "institution-exam-history", name: "Private examination results and history", parent: "institution-examinations" },
  { id: "institution-learner-report", name: "Authorized learner report", parent: "institution-reports" },
  { id: "institution-cohort-report", name: "Authorized cohort report", parent: "institution-reports" },
] as const satisfies readonly { id: string; name: string; parent: InstitutionDestination }[];
export type InstitutionAssessmentView = typeof institutionAssessmentViews[number]["id"];

const examTitle = institutionResources[2].title;
const sampleQuestions = [
  { id: "handover@2", label: "Identify information for a handover", version: "2" },
  { id: "clarification@1", label: "Write a clarification question", version: "1" },
  { id: "next-steps@1", label: "Summarize agreed next steps", version: "1" },
];
export type InstitutionExamDraft = { title: string; refs: string[] };
const initialDraft = { title: `${examTitle} · Draft`, refs: [sampleQuestions[0].id] };
type Go = (view: InstitutionAssessmentView) => void;

function Jump({ to, go, children }: { to: InstitutionAssessmentView; go: Go; children: ReactNode }) {
  return <Link href={`#${to}`} className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(to); }}>{children}<span aria-hidden="true">→</span></Link>;
}

export function InstitutionAssessmentLinks({ active, draft, go }: { active: InstitutionDestination; draft?: InstitutionExamDraft; go: Go }) {
  if (active === "institution-examinations") return <Card title="Private examination samples">
    <ul className="divide-y divide-line">
      <li className="flex flex-wrap items-center justify-between gap-x-4 pb-2"><div className="min-w-0"><p className="break-words font-semibold">{draft?.title ?? "Examination draft"}</p><p className="text-muted">{draft ? `${draft.refs.length} versioned question ${draft.refs.length === 1 ? "reference" : "references"}` : "No preview draft saved yet"}</p></div><Jump to="institution-exam-builder" go={go}>{draft ? "Open saved draft" : "Open builder"}</Jump></li>
      <li className="flex flex-wrap items-center justify-between gap-x-4 py-2"><div><p className="font-semibold">{examTitle}</p><p className="text-muted">{cohort} · Example assignment</p></div><Jump to="institution-exam-delivery" go={go}>View delivery preview</Jump></li>
      <li className="pt-2"><Jump to="institution-exam-history" go={go}>View results and history preview</Jump></li>
    </ul>
  </Card>;
  if (active === "institution-reports") return <Card title="Sample report views">
    <p className="text-muted">Explore how permitted institution activity would be displayed. These reports contain fictional course activity only.</p>
    <div className="flex flex-wrap gap-x-5"><Jump to="institution-learner-report" go={go}>Open learner report</Jump><Jump to="institution-cohort-report" go={go}>Open cohort report</Jump></div>
  </Card>;
  return null;
}

function ExamBuilder({ draft, save }: { draft?: InstitutionExamDraft; save: (draft: InstitutionExamDraft) => void }) {
  const [edit, setEdit] = useState(draft ?? initialDraft);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  function update(value: InstitutionExamDraft) { setEdit(value); setMessage(""); setError(false); }
  return <div className={detailGrid}>
    <Card title="Examination draft">
      <div className="flex flex-wrap gap-2"><Tag>Institution-private</Tag><Tag>Draft only</Tag></div>
      <form className="grid gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (!edit.title.trim() || !edit.refs.length) { setError(true); setMessage(!edit.title.trim() ? "Enter an examination title." : "Select at least one sample question."); return; }
        save({ ...edit, title: edit.title.trim() }); setMessage("Draft saved in this preview. It has not been published or assigned.");
      }}>
        <label className="grid gap-2 font-semibold">Examination title<Input value={edit.title} required maxLength={120} onChange={(event) => update({ ...edit, title: event.target.value })} /></label>
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-2 font-semibold">Institution question bank · sample</legend>
          {sampleQuestions.map((item) => <label key={item.id} className="flex min-h-11 min-w-0 items-center gap-3 rounded-control border border-line px-3 py-2 has-checked:border-brand has-checked:bg-soft-teal">
            <Input type="checkbox" checked={edit.refs.includes(item.id)} onChange={(event) => update({ ...edit, refs: event.target.checked ? [...edit.refs, item.id] : edit.refs.filter((ref) => ref !== item.id) })} />
            <span className="min-w-0 flex-1 font-semibold">{item.label}</span><Tag>v{item.version}</Tag>
          </label>)}
        </fieldset>
        <Button className="w-fit" type="submit">Save preview draft</Button>
        <p role={error ? "alert" : "status"} className="text-muted">{message}</p>
      </form>
    </Card>
    <Card title="Version and publication">
      <Facts rows={[["Question versions selected", String(edit.refs.length)], ["Visibility", "Institution only"], ["Delivery settings", "Not configured"]]} />
      <p className="text-muted">The draft references exact question versions. Saving doesn’t create a published exam or change earlier attempts. No answer keys are shown.</p>
      <div className="rounded-control bg-canvas p-3"><p className="font-semibold">Publication unavailable</p><p className="mt-1 text-muted">The preview does not schedule, publish or assign exams.</p></div>
    </Card>
  </div>;
}

const accessOptions = [
  ["sample", "Sample access available"],
  ["missing", "No access for this institution"],
  ["revoked", "Access withdrawn"],
] as const;
type Access = typeof accessOptions[number][0];
type Scenario = Access | "empty";
function ScenarioPicker({ value, change, label, empty }: { value: Scenario; change: (value: Scenario) => void; label: string; empty?: string }) {
  return <label className="grid max-w-sm gap-2 font-semibold">{label}
    <Select value={value} onChange={(event) => change(event.target.value as Scenario)}>
      {accessOptions.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      {empty && <option value="empty">{empty}</option>}
    </Select>
  </label>;
}

function Restricted({ state }: { state: Scenario }) {
  return <div className="grid gap-2 rounded-control bg-canvas p-4" role="status"><Tag caution>{state === "revoked" ? "Access withdrawn" : "Access unavailable"}</Tag>
    <p className="text-muted">{state === "revoked" ? "This example no longer has access. Record details are hidden; no saved work is changed." : "No records are shown without access in this institution. Access elsewhere does not grant access here."}</p>
  </div>;
}

function Delivery({ go }: { go: Go }) {
  const [scenario, setScenario] = useState<Scenario>("sample");
  return <div className={detailGrid}>
    <Card title="Learner entry preview">
      <ScenarioPicker value={scenario} change={setScenario} label="Delivery access scenario" />
      {scenario === "sample" ? <div className="grid gap-3 border-t border-line pt-4">
        <Heading level={3}>{examTitle}</Heading>
        <Facts rows={[["Assignment context", cohort], ["Example examination version", "Version 2"], ["Timing and attempts", "Not configured in this preview"]]} />
        <div className="rounded-control bg-canvas p-3" role="status"><p className="font-semibold">Starting an attempt is unavailable</p><p className="mt-1 text-muted">Institutional delivery is not connected. No questions, answers or live attempts are loaded.</p></div>
      </div> : <Restricted state={scenario} />}
    </Card>
    <Card title="Delivery boundary">
      <p className="text-muted">Institution delivery requires a permitted assignment and an eligible examination version. An authoring draft is never a learner attempt.</p>
      <Jump to="institution-exam-history" go={go}>View sample history</Jump>
    </Card>
  </div>;
}

const attempts = [
  { id: "Sample attempt B", version: "2", recorded: "12 Feb 2025" },
  { id: "Sample attempt A", version: "1", recorded: "5 Dec 2024" },
];
function ExamHistory() {
  const [scenario, setScenario] = useState<Scenario>("sample");
  const [version, setVersion] = useState("All versions");
  const visible = attempts.filter((item) => version === "All versions" || item.version === version);
  return <div className={detailGrid}>
    <Card title="Attempt history">
      <ScenarioPicker value={scenario} change={setScenario} label="History access scenario" empty="No submitted attempts" />
      {scenario === "sample" ? <>
        <Heading level={3}>{examTitle}</Heading>
        <label className="grid max-w-sm gap-2 font-semibold">Examination version<Select value={version} onChange={(event) => setVersion(event.target.value)}><option>All versions</option><option value="2">Version 2</option><option value="1">Version 1</option></Select></label>
        <p className="text-muted" role="status">{visible.length} sample {visible.length === 1 ? "attempt" : "attempts"}</p>
        <ul className="divide-y divide-line border-t border-line">{visible.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-3"><div><p className="font-semibold">{item.id}</p><p className="text-muted">Version {item.version} · {item.recorded}</p></div><Tag>Submitted</Tag></li>)}</ul>
      </> : scenario === "empty" ? <p role="status" className="rounded-control bg-canvas p-3 text-muted">No submitted attempts are available in this example.</p> : <Restricted state={scenario} />}
    </Card>
    <Card title="Results unavailable">
      <p className="text-muted">A submission is not an evaluated result. No approved results, answers or marking records are connected. Historical attempts keep their original examination version.</p>
      <p className="text-muted">Institution examination records do not establish VocaClin language proficiency.</p>
    </Card>
  </div>;
}

const sampleLearners = ["Amara Okafor", "Tomás Herrera"] as const;
const courseNames = institutionResources.filter((item) => item.kind === "Platform course").map(({ title }) => title);
const activity = [
  { learner: sampleLearners[0], course: courseNames[0], state: "Completed" },
  { learner: sampleLearners[0], course: courseNames[1], state: "In progress" },
  { learner: sampleLearners[1], course: courseNames[0], state: "In progress" },
] as const;

function Report({ aggregate }: { aggregate: boolean }) {
  const [scenario, setScenario] = useState<Scenario>("sample");
  const [course, setCourse] = useState("All courses");
  const [learner, setLearner] = useState<string>(sampleLearners[0]);
  const rows = activity.filter((row) => (aggregate || row.learner === learner) && (course === "All courses" || row.course === course));
  const completed = rows.filter((row) => row.state === "Completed").length;
  const active = rows.length - completed;
  const breakdown = [{ name: "Completed", count: completed }, { name: "In progress", count: active }];
  return <div className={detailGrid}>
    <Card title={aggregate ? "Cohort activity snapshot" : "Assigned learning activity"}>
      <ScenarioPicker value={scenario} change={setScenario} label="Report access scenario" empty="No report data" />
      {scenario === "sample" ? <>
        <p className="font-semibold">{cohort} <span className="font-normal text-muted">· Fictional snapshot</span></p>
        <div className="grid gap-3 @min-[64rem]:grid-cols-2">
          {!aggregate && <label className="grid gap-2 font-semibold">Sample learner<Select value={learner} onChange={(event) => setLearner(event.target.value)}>{sampleLearners.map((name) => <option key={name}>{name}</option>)}</Select></label>}
          <label className="grid gap-2 font-semibold">Course<Select value={course} onChange={(event) => setCourse(event.target.value)}>{["All courses", ...courseNames].map((name) => <option key={name}>{name}</option>)}</Select></label>
        </div>
        <p role="status" className="text-muted">{rows.length ? `${rows.length} sample course ${rows.length === 1 ? "record" : "records"} · ${completed} completed · ${active} in progress` : "No sample records match these filters."}</p>
        {rows.length > 0 && (aggregate ? <ul className="grid gap-4 rounded-control bg-canvas p-4">{breakdown.map(({ name, count }) => <li className="grid gap-2" key={name}>
          <div className="flex flex-wrap justify-between gap-2 font-semibold"><span>{name}</span><span>{count} of {rows.length}</span></div>
          <svg aria-hidden="true" className="h-2 w-full rounded-full bg-line"><rect height="100%" width={`${count / rows.length * 100}%`} fill="var(--color-brand)" /></svg>
        </li>)}</ul> : <ul className="divide-y divide-line border-t border-line">{rows.map((row) => <li key={row.course} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="font-semibold">{row.course}</span><Tag>{row.state}</Tag></li>)}</ul>)}
      </> : scenario === "empty" ? <p role="status" className="rounded-control bg-canvas p-3 text-muted">No eligible institution activity is available for this report.</p> : <Restricted state={scenario} />}
    </Card>
    <Card title="What this report includes">
      <Tag>View only</Tag>
      <p className="text-muted">{aggregate ? "Counts refer to course records, not unique learners or the current cohort roster. The cohort view does not list individual learners." : "The learner view shows assigned course records only. It does not display personal goals, practice, feedback or exam responses."}</p>
      <p className="text-muted">Activity status is not a proficiency measure. Downloading, exporting and sharing require separate authorization and are unavailable here.</p>
    </Card>
  </div>;
}

export default function InstitutionAssessmentReports({ view, draft, save, go }: { view: InstitutionAssessmentView; draft?: InstitutionExamDraft; save: (draft: InstitutionExamDraft) => void; go: Go }) {
  switch (view) {
    case "institution-exam-builder": return <ExamBuilder draft={draft} save={save} />;
    case "institution-exam-delivery": return <Delivery go={go} />;
    case "institution-exam-history": return <ExamHistory />;
    case "institution-learner-report": return <Report aggregate={false} />;
    case "institution-cohort-report": return <Report aggregate />;
  }
}
