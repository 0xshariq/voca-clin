import { useRef, useState } from "react";
import { Button, Heading, Input, panel } from "./design-system";

type Section = { title: string; copy: string };
type Workspace = { name: string; intro: string; sections: readonly Section[] };

export const institutionWorkspaces = {
  "institution-overview": { name: "Organization Overview", intro: "An overview of learning in one institution.", sections: [
    { title: "Cohort progress", copy: "No authorized cohort data is connected. Completion rates and proficiency estimates are not shown." },
    { title: "Assignments and examinations", copy: "No schedule is connected. This preview does not show deadlines, upcoming examinations or seat utilization." },
  ] },
  members: { name: "Members", intro: "Institution membership is separate from a person’s private learning.", sections: [
    { title: "Membership directory", copy: "The directory is read-only in this preview. Role changes, CSV imports, bulk selection and invitation delivery are unavailable." },
    { title: "Institution roles", copy: "Owner, Admin, Coordinator, Teacher, Evaluator and Learner are scoped to the institution. These roles are not Platform Operations roles." },
  ] },
  cohorts: { name: "Cohorts", intro: "Cohorts group members within a single institution.", sections: [
    { title: "Cohort directory", copy: "No live cohorts are loaded. Creating cohorts, changing membership and bulk moves are unavailable here." },
    { title: "Cohort reporting", copy: "Cohort membership does not grant access to personal learning or establish language proficiency." },
  ] },
  "learning-activities": { name: "Learning Activities", intro: "Browse examples of VocaClin learning activities. Viewing the catalogue does not grant access.", sections: [
    { title: "Activity access", copy: "There are no availability toggles or assignment actions here. Institution-created courses are outside Release 1." },
  ] },
  assignments: { name: "Assignments", intro: "Platform learning programmes and private examinations have separate delivery and access rules.", sections: [
    { title: "Assignments", copy: "No live assignments are loaded. This preview cannot create, deliver or withdraw assignments." },
    { title: "Enrolment", copy: "An assignment alone does not establish a learner’s entitlement. Personal access stays separate." },
  ] },
  "institution-examinations": { name: "Examinations", intro: "Private institution examinations are separate from the public catalogue.", sections: [
    { title: "Private examinations", copy: "No institution examination content, responses or results are loaded. Authoring and delivery are unavailable here." },
    { title: "Results boundary", copy: "Institution medical-knowledge examination results are not evidence of VocaClin language proficiency." },
  ] },
  "institution-reports": { name: "Reports", intro: "Institution reporting is limited to authorized data.", sections: [
    { title: "Learner and cohort reporting", copy: "No approved data source is connected. This preview shows no proficiency distribution, average scores or private learner activity." },
    { title: "Reporting permissions", copy: "Viewing, downloading, exporting and external sharing require separate authorization. No report artifacts are available here." },
  ] },
  "institution-settings": { name: "Organization Settings", intro: "Organization settings do not change someone’s personal account or personal learning access.", sections: [
    { title: "Organization profile and membership", copy: "This preview has no organization settings to edit. It does not assume domain auto-join, verification, paid plans or seat caps." },
    { title: "Roles and privacy", copy: "Role changes remain gated. Personal learning stays private by default and is separate from assigned or explicitly authorized institution data." },
  ] },
} as const satisfies Record<string, Workspace>;

export const operationsWorkspaces = {
  "operations-overview": { name: "Operations Overview", intro: "Navigate the Operations previews without opening production data or assuming a staff role.", sections: [
    { title: "Operational queues", copy: "No work queues are connected. Queue totals, priorities and response or resolution targets are not shown." },
    { title: "System health and oversight", copy: "There is no live service status, AI monitoring or recent staff activity in this preview." },
  ] },
  "operations-users": { name: "User Management", intro: "Account administration is separate from access to learner activity.", sections: [
    { title: "Account directory", copy: "No user records are loaded. The preview does not send resets, suspend accounts or expose account exports." },
    { title: "Private learner data", copy: "An account view is not permission to inspect private goals, practice, responses or learner history." },
  ] },
  "operations-organizations": { name: "Organization Management", intro: "Organization onboarding and account state are separate from learner access.", sections: [
    { title: "Organization directory", copy: "No applications or organizations are loaded. This preview makes no verification, seat allocation or plan claims." },
    { title: "Onboarding and status decisions", copy: "There are no direct approval, suspension or request-information actions here. Governed decisions belong to authorized workflows." },
  ] },
  "operations-exams": { name: "Examination Governance", intro: "Governance of platform examinations does not expose private institution exams.", sections: [
    { title: "Platform examination catalogue", copy: "No approved versions are loaded. The preview does not presume durations, retake intervals or marking standards." },
    { title: "Governed changes", copy: "No policy change can be proposed or approved here. Private institution questions and results are not shown." },
  ] },
  "operations-safety": { name: "Trust & Safety", intro: "Case handling and access to private evidence are separate.", sections: [
    { title: "Case inbox", copy: "No reports, evidence or case history are loaded. This preview makes no priority, countdown or response-time claims." },
    { title: "Case actions", copy: "Requesting evidence access, issuing warnings, escalating and enforcing restrictions are not available here." },
  ] },
  "operations-activity": { name: "Activity Monitoring", intro: "Operational monitoring is not a view into individual learner activity.", sections: [
    { title: "Activity signals", copy: "No telemetry source is connected. This preview does not show live sessions, activity totals or anomaly alerts." },
    { title: "Event visibility", copy: "Individual learner activity and private assessment responses are not shown." },
  ] },
  "operations-analytics": { name: "Analytics & Reporting", intro: "Staff metrics use approved definitions and default to aggregate or de-identified data.", sections: [
    { title: "Platform metrics", copy: "No approved metric source is connected. No growth figures, average CEFR gain or individual learner data are shown." },
    { title: "Aggregated exports", copy: "Report visibility does not grant export permission. This preview has no export or scheduled reporting controls." },
  ] },
  "operations-audit": { name: "Audit & Oversight", intro: "Independent, read-only Auditor view. This preview does not assign the Auditor role.", sections: [
    { title: "Audit history", copy: "No audit records are loaded. Audit entries are not editable or deletable through the staff panel. Audit access does not expose underlying private learner data." },
    { title: "Read-only oversight", copy: "Auditors do not approve or deny access requests. Reading an audit record does not authorize downloading or exporting it." },
  ] },
  "operations-approvals": { name: "Approval Center", intro: "Separate from Audit & Oversight. Browsing the preview does not grant approval authority.", sections: [
    { title: "Approval requests", copy: "No requests are loaded. Requesting, deciding and executing an action are separate steps and are not available in this preview." },
    { title: "Independent decisions", copy: "A requester cannot approve their own request. Only an eligible independent approver may decide a request; detailed staff-role permissions remain open." },
  ] },
} as const satisfies Record<string, Workspace>;

export type InstitutionDestination = keyof typeof institutionWorkspaces;
export type AdditionalOperationsDestination = keyof typeof operationsWorkspaces;

export function FilterChoices({ label, options, value, change }: { label: string; options: readonly string[]; value: string; change: (value: string) => void }) {
  return <div aria-label={label} role="group" className="flex flex-wrap gap-2">
    {options.map((option) => <Button key={option} className="rounded-full" tone={value === option ? "primary" : "secondary"} aria-pressed={value === option} onClick={() => change(option)}>{option}</Button>)}
  </div>;
}

const libraryMaterials = [
  { name: "Ward & Anatomy Glossary", type: "Glossaries", label: "Glossary" },
  { name: "SBAR Handover Guide", type: "Guides", label: "Guide" },
  { name: "Consultation Phrases", type: "Audio", label: "Audio · playback not available" },
  { name: "Referral Letter Template", type: "Templates", label: "Writing template" },
  { name: "Medication Vocabulary", type: "Glossaries", label: "Glossary" },
  { name: "Empathy Expressions", type: "Guides", label: "Guide" },
];

export function LibraryFilters() {
  const [type, setType] = useState("All");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const matches = libraryMaterials.filter((item) => (type === "All" || item.type === type) && item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <section aria-labelledby="nav-library" className="grid gap-4">
    <Heading id="nav-library">Reference materials</Heading>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid w-full max-w-sm gap-1.5 font-semibold">Search library<Input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" /></label>
      <FilterChoices label="Library material type" options={["All", "Glossaries", "Guides", "Audio", "Templates"]} value={type} change={setType} />
    </div>
    <p className="text-muted" role="status">{matches.length ? `${matches.length} sample ${matches.length === 1 ? "material" : "materials"}` : "No materials match these filters."}</p>
    {matches.length > 0 ? <ul className="grid gap-3 @min-[64rem]:grid-cols-3">{matches.map(({ name, label }) => <li className={`${panel} p-4`} key={name}><Heading level={3}>{name}</Heading><p className="mt-1 text-muted">{label}</p></li>)}</ul> :
      <div className={`${panel} p-4`}><Button tone="secondary" onClick={() => { setQuery(""); setType("All"); search.current?.focus(); }}>Clear filters</Button></div>}
    <p className="text-muted">Reference catalogue preview only. No media or downloads are opened.</p>
  </section>;
}

const activitySamples = [
  { name: "Ward Vocabulary Essentials", type: "Courses", label: "Platform course" },
  { name: "Pharmacy Terminology", type: "Courses", label: "Platform course" },
  { name: "Ward Communication Scenarios", type: "Scenario packs", label: "Practice example · not assignable here" },
];

export function WorkspaceSections({ workspace, activities = false }: { workspace: Workspace; activities?: boolean }) {
  const [type, setType] = useState("All");
  const matches = activitySamples.filter((item) => type === "All" || item.type === type);
  return <>
    {activities && <section className="grid gap-3" aria-label="Sample learning activities">
      <FilterChoices label="Learning activity type" options={["All", "Courses", "Scenario packs"]} value={type} change={setType} />
      <p role="status" className="text-muted">{matches.length} sample {matches.length === 1 ? "activity" : "activities"}</p>
      <ul className={`${panel} divide-y divide-line`}>{matches.map(({ name, label }) => <li className="p-4" key={name}><Heading level={3}>{name}</Heading><p className="mt-1 text-muted">{label}</p></li>)}</ul>
    </section>}
    <div className="grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      {workspace.sections.map(({ title, copy }) => <section className={`${panel} min-w-0 p-5`} key={title}><Heading>{title}</Heading><p className="mt-2 leading-relaxed text-muted">{copy}</p></section>)}
    </div>
  </>;
}
