import { useState, type ReactNode } from "react";
import { Button, Heading, Input, Link, Select } from "./design-system";
import { Card, Facts, Tag, detailGrid } from "./InstitutionDetails";

export const contributorIntakeView = { id: "ops-contributor-intake", name: "Examination material intake and governance review", parent: "operations-exams" } as const;

export const operationsRecordViews = [
  { id: "ops-account-detail", name: "User account detail", parent: "operations-users" },
  { id: "ops-organization-review", name: "Organization detail and onboarding review", parent: "operations-organizations" },
  { id: "ops-curriculum-structure", name: "Curriculum structure editor and history", parent: "curriculum" },
  { id: "ops-content-version", name: "Content version, review and publication detail", parent: "content" },
  { id: "ops-examination-governance", name: "Examination governance detail", parent: "operations-exams" },
  { id: "ops-question-governance", name: "Question-bank governance detail", parent: "operations-exams" },
  { id: "ops-credential-history", name: "Credential correction and status history", parent: "credential-management" },
  contributorIntakeView,
] as const;
export type OperationsRecordView = typeof operationsRecordViews[number]["id"];
type Go = (view: OperationsRecordView) => void;

function Jump({ to, go, children }: { to: OperationsRecordView; go: Go; children: ReactNode }) {
  return <Link className="w-fit font-semibold text-brand" href={`#${to}`} onClick={(event) => { event.preventDefault(); go(to); }}>{children}<span aria-hidden="true">→</span></Link>;
}

export function OperationsRecordLinks({ active, go }: { active: string; go: Go }) {
  const links = operationsRecordViews.filter(({ parent }) => parent === active);
  return links.length > 0 ? <Card title="Explore sample details">
    <p className="text-muted">Open a design preview without accessing live Operations records.</p>
    <div className="flex flex-wrap gap-x-5">{links.map(({ id, name }) => <Jump key={id} to={id} go={go}>{name}</Jump>)}</div>
  </Card> : null;
}

function Boundary({ title, children }: { title: string; children: ReactNode }) {
  return <Card title={title}><Tag caution>Actions unavailable</Tag><div className="grid gap-3 text-muted">{children}</div></Card>;
}

function AccountDetail() {
  const [scenario, setScenario] = useState("sample");
  return <div className={detailGrid}>
    <Card title="Account record">
      <label className="grid max-w-xs gap-2 font-semibold">Account preview scenario<Select value={scenario} onChange={(event) => setScenario(event.target.value)}><option value="sample">Fictional record</option><option value="restricted">Access unavailable</option></Select></label>
      {scenario === "sample" ? <>
        <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft-teal font-bold">AO</span><div className="flex-1"><Heading level={3}>Amara O.</Heading><p className="text-muted">Sample learner · DEMO-U01</p></div><Tag>Sample only</Tag></div>
        <Facts rows={[["Contact", "a•••@example.test"], ["Account identity", "One VocaClin account"], ["Personal learning", "Not visible here"]]} />
      </> : <p role="status" className="rounded-control bg-canvas p-4 font-semibold">Account details are hidden when access cannot be confirmed.</p>}
    </Card>
    <Boundary title="Account administration">
      <p>Account records and learner activity are separate. This preview can’t act as the learner, reset sign-in, change account status, or export data.</p>
    </Boundary>
  </div>;
}

function OrganizationReview() {
  const [area, setArea] = useState("Profile");
  return <div className={detailGrid}>
    <Card title="Sample Training College">
      <div className="flex flex-wrap gap-2"><Tag>Fictional organization</Tag><Tag caution>No verification claim</Tag></div>
      <div role="group" aria-label="Organization record sections" className="flex flex-wrap gap-2 border-b border-line pb-3">
        {["Profile", "Onboarding review"].map((item) => <Button key={item} tone={area === item ? "primary" : "secondary"} aria-pressed={area === item} onClick={() => setArea(item)}>{item}</Button>)}
      </div>
      {area === "Profile" ? <Facts rows={[["Reference", "DEMO-ORG01"], ["Organization type", "Training institute"], ["Onboarding verification", "Not established"]]} /> :
        <section className="grid gap-2"><Heading level={3}>Review information</Heading><Facts rows={[["Application evidence", "No files loaded"], ["Recorded review decision", "None in this preview"], ["Follow-up", "No request sent"]]} /><p className="text-muted">Reviewing an onboarding record does not verify an institution.</p></section>}
    </Card>
    <Boundary title="Onboarding decisions">
      <p>Approving, rejecting and requesting information are not available. This screen does not set onboarding requirements, alter memberships or allocate seats.</p>
    </Boundary>
  </div>;
}

const curriculum = [
  { id: "draft", label: "Draft structure", module: "Ward communication", reference: "Clear explanations · Content v2" },
  { id: "earlier", label: "Structure v1 · Historical example", module: "Everyday ward communication", reference: "Clear explanations · Content v1" },
] as const;
export const defaultCurriculumLabel: string = curriculum[0].module;

function CurriculumStructure({ moduleName, save, go }: { moduleName: string; save: (value: string) => void; go: Go }) {
  const [selected, setSelected] = useState("draft");
  const [edit, setEdit] = useState(moduleName);
  const [notice, setNotice] = useState("");
  const version = curriculum.find(({ id }) => id === selected) ?? curriculum[0];
  return <div className={detailGrid}>
    <Card title="Ward Communication · sample curriculum">
      <label className="grid max-w-sm gap-2 font-semibold">Structure version<Select value={selected} onChange={(event) => setSelected(event.target.value)}>{curriculum.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</Select></label>
      <ol className="grid gap-2 rounded-control border border-line bg-canvas p-4">
        <li><p className="text-muted">Sample module</p><p className="break-words font-semibold">{selected === "draft" ? moduleName : version.module}</p></li>
        <li className="ml-3 border-l-2 border-line pl-3"><p className="text-muted">Exact content reference</p><p className="font-semibold">{version.reference}</p></li>
      </ol>
      {selected === "draft" ? <form className="grid gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!edit.trim()) { setNotice("Enter a name for the sample module."); return; }
        save(edit.trim()); setEdit(edit.trim()); setNotice("Draft module name saved for this preview session.");
      }}>
        <label className="grid gap-2 font-semibold">Draft module name<Input required maxLength={100} value={edit} onChange={(event) => { setEdit(event.target.value); setNotice(""); }} /></label>
        <Button className="w-fit" type="submit">Save preview draft</Button><p role="status" className="text-muted">{notice}</p>
      </form> : <p className="text-muted">Historical versions are read-only. The draft does not change earlier references.</p>}
    </Card>
    <Boundary title="Curriculum publication">
      <p>Saving renames one fictional module only. It doesn’t change the referenced content, register a real version or publish the structure.</p>
      <Jump to="ops-content-version" go={go}>Open content governance</Jump>
    </Boundary>
  </div>;
}

const content = [
  { version: "2", rights: "No rights evidence attached in this example", review: "No review decision", publication: "Not published" },
  { version: "1", rights: "Historical evidence not loaded", review: "Historical review not loaded", publication: "Historical decision not loaded" },
];

function ContentVersion() {
  const [version, setVersion] = useState("2");
  const record = content.find((item) => item.version === version) ?? content[0];
  return <div className={detailGrid}>
    <Card title="Clear explanations">
      <label className="grid max-w-xs gap-2 font-semibold">Content version<Select value={version} onChange={(event) => setVersion(event.target.value)}>{content.map((item) => <option key={item.version} value={item.version}>Version {item.version}</option>)}</Select></label>
      <div className="grid gap-3" role="status" aria-label="Version checks">
        {([["Rights evidence", record.rights], ["Review record", record.review], ["Publication decision", record.publication]]).map(([label, text]) => <div className="grid gap-1 rounded-control bg-canvas p-3" key={label}><p className="font-semibold">{label}</p><p className="text-muted">{text}</p></div>)}
      </div>
    </Card>
    <Boundary title="Version-specific governance">
      <p>Rights, review and publication apply to the selected content version. A decision on another version does not apply here.</p>
      <p>No files, contributor intake, review decisions or publication actions are available.</p>
    </Boundary>
  </div>;
}

const questionVersions = [
  { id: "Q-DEMO · v2", exam: "Version 2", state: "Referenced in examination v2" },
  { id: "Q-DEMO · v1", exam: "Version 1", state: "Referenced in examination v1" },
];

function ExaminationGovernance({ go }: { go: Go }) {
  const [pin, setPin] = useState(questionVersions[0].id);
  const record = questionVersions.find(({ id }) => id === pin) ?? questionVersions[0];
  return <div className={detailGrid}>
    <Card title="Handover Skills Check · platform sample">
      <label className="grid max-w-xs gap-2 font-semibold">Examination version<Select value={pin} onChange={(event) => setPin(event.target.value)}>{questionVersions.map((item) => <option key={item.id} value={item.id}>{item.exam}</option>)}</Select></label>
      <Facts rows={[["Question version pinned in this example", record.id], ["Delivery rules", "No approved settings loaded"], ["Publication decision", "Not available"]]} />
      <Jump to="ops-question-governance" go={go}>Open question-bank governance</Jump>
    </Card>
    <Boundary title="Examination policy">
      <p>Published examinations retain their exact question versions and settings. No timer, passing rule or retake limit is assumed here. Private institution exams are not included.</p>
    </Boundary>
  </div>;
}

function QuestionGovernance({ go }: { go: Go }) {
  const [pin, setPin] = useState(questionVersions[0].id);
  const record = questionVersions.find(({ id }) => id === pin) ?? questionVersions[0];
  return <div className={detailGrid}>
    <Card title="Platform sample bank">
      <label className="grid max-w-xs gap-2 font-semibold">Question version<Select value={pin} onChange={(event) => setPin(event.target.value)}>{questionVersions.map(({ id }) => <option key={id}>{id}</option>)}</Select></label>
      <Facts rows={[["Question type", "Written response"], ["Owner context", "Platform sample"], ["Version usage", record.state], ["Question content and answer key", "Not shown"]]} />
      <Jump to="ops-examination-governance" go={go}>Open examination governance</Jump>
    </Card>
    <Boundary title="Question-bank permissions">
      <p>Referenced versions aren’t silently overwritten. No version writes, retirement or bank membership changes are available here. Personal and institution-private banks are not shown.</p>
    </Boundary>
  </div>;
}

function CredentialHistory() {
  const [issuer, setIssuer] = useState("VocaClin");
  return <div className={detailGrid}>
    <Card title="Issuer and status history">
      <label className="grid max-w-xs gap-2 font-semibold">Issuer scenario<Select value={issuer} onChange={(event) => setIssuer(event.target.value)}>{["VocaClin", "Institution issuer", "External issuer"].map((item) => <option key={item}>{item}</option>)}</Select></label>
      {issuer === "VocaClin" ? <>
        <Tag>History layout example</Tag>
        <Facts rows={[["Credential category", "Course completion"], ["Issued record", "None — this is a design sample"]]} />
        <ol className="grid gap-3 border-l-2 border-line pl-4">
          <li><p className="font-semibold">Correction entry</p><p className="text-muted">No correction recorded. An authorized correction would retain the earlier record.</p></li>
          <li><p className="font-semibold">Original issuance</p><p className="text-muted">No issuance record is loaded. Course completion is not a proficiency credential.</p></li>
        </ol>
      </> : <div role="status" className="grid gap-2 rounded-control bg-canvas p-3"><Tag caution>Managed by the original issuer</Tag><p className="text-muted">VocaClin cannot correct or revoke this issuer’s credential. No verification or status is implied.</p></div>}
    </Card>
    <Boundary title="Credential administration">
      <p>No issuance, correction, revocation, download or verification actions are available. This preview does not establish eligibility or approval.</p>
    </Boundary>
  </div>;
}

function ContributorIntake({ go }: { go: Go }) {
  return <>
    <section aria-labelledby="contributor-intake-status" className="flex flex-wrap items-start gap-4 rounded-panel bg-admin p-5 text-white @min-[64rem]:p-6">
      <span className="grid size-11 shrink-0 place-items-center rounded-control bg-soft-teal text-ink">
        <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z" /></svg>
      </span>
      <div className="grid min-w-0 flex-1 gap-2">
        <div className="flex flex-wrap gap-2"><Tag caution>Awaiting SPEC-22</Tag><Tag>Staff-side preview</Tag></div>
        <Heading id="contributor-intake-status">Examination material intake is unavailable</Heading>
        <p className="max-w-prose text-soft-teal">Release 1 has not settled how examination materials can be submitted or who is eligible to contribute. This preview does not accept submissions.</p>
      </div>
    </section>
    <div className={detailGrid}>
      <Card title="Decisions still open">
        <Facts rows={[["Intake method", "Not confirmed"], ["Contributor eligibility", "Not confirmed"]]} />
        <p className="text-muted">How to record the material’s source and attribution depends on the approved intake method. This preview does not specify or collect those details.</p>
      </Card>
      <Card title="Governance review">
        <div><Tag caution>Unavailable</Tag></div>
        <p className="text-muted">No submissions or review records are shown. There are no upload, eligibility, review decision or publishing controls, and no public contributor entry point.</p>
        <div className="border-t border-line pt-2"><Jump to="ops-examination-governance" go={go}>View platform exam governance</Jump></div>
      </Card>
    </div>
  </>;
}

export default function OperationsRecordPreview({ view, go, moduleName, save }: { view: OperationsRecordView; go: Go; moduleName: string; save: (value: string) => void }) {
  switch (view) {
    case "ops-account-detail": return <AccountDetail />;
    case "ops-organization-review": return <OrganizationReview />;
    case "ops-curriculum-structure": return <CurriculumStructure moduleName={moduleName} save={save} go={go} />;
    case "ops-content-version": return <ContentVersion />;
    case "ops-examination-governance": return <ExaminationGovernance go={go} />;
    case "ops-question-governance": return <QuestionGovernance go={go} />;
    case "ops-credential-history": return <CredentialHistory />;
    case "ops-contributor-intake": return <ContributorIntake go={go} />;
  }
}
