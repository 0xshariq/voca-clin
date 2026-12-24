import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Heading, IconButton, Input, Link, Select, TextArea, panel, system, wrap } from "./design-system";
import OrganizationRegistration, { OrganizationPreviewControls, type OrganizationScenario } from "./OrganizationRegistration";
import { LibraryFilters, WorkspaceSections, institutionWorkspaces, operationsWorkspaces, type AdditionalOperationsDestination, type InstitutionDestination } from "./WorkspaceCorrections";
import ExaminationPreview, { examTitle, examViews, type ExamView, type SampleAttempt } from "./ExaminationPreview";
import PrivateExaminations, { initialAuthoring, privateExamViews, type PrivateExamView } from "./PrivateExaminations";
import { releaseDesignDone, releaseDesignInventory, releaseDesignTotal } from "./release-design-inventory";
import IdentityJourney, { availableInstitutions, ExperiencePicker, IdentityControls, experienceView, identityViews, sampleInstitutions, type IdentityOutcome, type IdentityView, type InstitutionAvailability, type SampleExperience, type SampleInstitution, type SessionStage } from "./IdentityJourney";
import InstitutionDetails, { InstitutionDetailLinks, initialInstitutionDetails, institutionDetailViews, type InstitutionDetailView, type InstitutionDetailsData } from "./InstitutionDetails";
import InstitutionAssessmentReports, { InstitutionAssessmentLinks, institutionAssessmentViews, type InstitutionAssessmentView, type InstitutionExamDraft } from "./InstitutionAssessmentReports";
import LearnerOutcomePreviews, { learnerOutcomeViews, type LearnerOutcomeView, type PlacementMemory, type ResultEntry } from "./LearnerOutcomePreviews";
import OrganizationSettingsPreview, { OrganizationSettingsLink, organizationSettingsView, type OrganizationProfile } from "./OrganizationSettingsPreview";
import { EvaluationPreview, LearnerAccessPreview, evaluatorViews, learnerAccessViews, type EvaluationScenario, type EvaluatorView, type LearnerAccessView } from "./ReleaseAccessPreviews";
import OperationsRecordPreview, { OperationsRecordLinks, defaultCurriculumLabel, operationsRecordViews, type OperationsRecordView } from "./OperationsRecordPreviews";
import OperationsWorkflowDesign, { OperationsWorkflowLinks, operationsWorkflowViews, type OperationsWorkflowView } from "./OperationsWorkflowDesigns";
import OperationsServiceDesign, { OperationsServiceLinks, operationsServiceViews, type OperationsServiceView } from "./OperationsServiceDesigns";
import Notifications, { CatalogSearch, CredentialDesign, DesignLink, credentialDesignViews, discoveryDesignViews, type CatalogItem, type ClaimDraft, type DiscoveryDesignView, type NotificationReadState } from "./ReleaseDiscoveryDesigns";

const icons = {
  building: "M3 9h18M5 10v8m5-8v8m4-8v8m5-8v8M3 20h18M12 3l9 5H3l9-5Z",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-7-8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4-3a3 3 0 0 1 0 6",
  list: "m3 6 1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2M10 6h11m-11 7h11m-11 7h11",
  lock: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z",
  info: "M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  mail: "M3 5h18v14H3zm0 1 9 7 9-7",
  menu: "M4 6h16M4 12h16M4 18h16",
  book: "M12 6c-3-3-6-3-9-2v14c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2Zm0 0v14",
  chat: "M20 11a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 14-4ZM8 11h8m-8 3h5",
  audio: "M3 14v-2a9 9 0 0 1 18 0v2M3 13h4v7H3zm14 0h4v7h-4z",
  pen: "M4 16 16 4l4 4L8 20H4zm10-10 4 4",
  clock: "M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  search: "m16 16 5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  desktop: "M3 4h18v13H3zm9 13v4m-5 0h10",
  phone: "M7 2h10v20H7zm4 17h2",
  check: "m4 12 5 5L20 6",
  close: "m5 5 14 14M19 5 5 19",
  home: "m3 10 9-7 9 7M5 9v12h5v-6h4v6h5V9",
  target: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5 0h.01",
  trend: "M3 3v18h18M6 15l4-5 4 3 6-8",
  award: "M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM9 14l-2 7 5-2 5 2-2-7",
};
type IconName = keyof typeof icons;
function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={icons[name]} /></svg>;
}

type LearnerNavigationView = "learning" | "course" | "lesson" | "practice" | "library";
type OperationsView = "credential-management" | "editorial" | "operations";
type View = LearnerNavigationView | OperationsView | OperationsRecordView | OperationsWorkflowView | OperationsServiceView | DiscoveryDesignView | ExamView | PrivateExamView | IdentityView | InstitutionDetailView | InstitutionAssessmentView | LearnerOutcomeView | EvaluatorView | LearnerAccessView | typeof organizationSettingsView.id | typeof experienceView.id | "institution-workspace" | "home" | "enquiry" | "discovery" | "dashboard" | "assessment" | "placement" | "feedback" | "goals" | "progress" | "credentials" | "onboarding" | "settings" | "signin" | "signup" | "institution-signin" | "institution-registration" | "invitation" | "system";
const learnerNavigationViews = [
  { id: "learning", name: "Learning" }, { id: "course", name: "Course overview" }, { id: "lesson", name: "Lesson viewer" }, { id: "practice", name: "Practice" }, { id: "library", name: "Library" },
] as const satisfies readonly { id: LearnerNavigationView; name: string }[];
const views: { id: View; name: string }[] = [{ id: "home", name: "Homepage" }, { id: "enquiry", name: "Institutional enquiry" }, { id: "discovery", name: "Learning discovery" }, { id: "dashboard", name: "Learner dashboard" }, { id: "goals", name: "Learning Goals" }, ...learnerNavigationViews, { id: "progress", name: "Progress" }, { id: "credentials", name: "Learner credentials" }, { id: "assessment", name: "Assessment" }, { id: "placement", name: "Placement (gated)" }, { id: "feedback", name: "Feedback (gated)" }, { id: "onboarding", name: "Learner onboarding" }, { id: "settings", name: "Profile & Settings" }, { id: "signin", name: "Learner sign-in" }, { id: "signup", name: "Learner sign-up" }, { id: "institution-signin", name: "Institution sign-in" }, { id: "institution-registration", name: "Institution registration" }, { id: "invitation", name: "Invitation acceptance" }, { id: "credential-management", name: "Operations credential management" }, { id: "editorial", name: "Operations curriculum & content" }, { id: "system", name: "Design system" }];
views.splice(views.findIndex(({ id }) => id === "credential-management"), 0, { id: "institution-workspace", name: "Institution workspace" }, ...institutionDetailViews, ...institutionAssessmentViews, ...evaluatorViews, organizationSettingsView, { id: "operations", name: "Operations workspace" }, ...operationsRecordViews, ...operationsWorkflowViews, ...operationsServiceViews, discoveryDesignViews[1]);
views.splice(views.findIndex(({ id }) => id === "credentials") + 1, 0, ...credentialDesignViews, discoveryDesignViews[2]);
views.splice(views.findIndex(({ id }) => id === "discovery") + 1, 0, discoveryDesignViews[0]);
views.splice(views.findIndex(({ id }) => id === "settings") + 1, 0, ...learnerAccessViews);
views.splice(views.findIndex(({ id }) => id === "assessment") + 1, 0, ...examViews, ...privateExamViews);
views.splice(views.findIndex(({ id }) => id === "feedback") + 1, 0, ...learnerOutcomeViews);
views.splice(views.findIndex(({ id }) => id === "signup") + 1, 0, ...identityViews, experienceView);
const corrections: readonly { title: string; status: "Complete" | "In progress" | "Pending"; note: string }[] = [
  { title: "Assessment and placement configuration", status: "Complete", note: "Assessment no longer assumes timings or attempt rules. The Placement reference shows availability only, with no start action or unapproved configuration. Phase 11 remains gated." },
  { title: "Premature results, placement and AI claims", status: "Complete", note: "Homepage, Discovery, Dashboard, Assessment, Feedback, Placement, Onboarding and Settings omit premature claims and actions. No evaluated result, placement result or AI feature is exposed." },
  { title: "Learner and operations credentials", status: "Complete", note: "Both previews show gated availability without issued records, eligibility thresholds, proficiency claims or active credential actions. Phase 12 approvals remain open." },
  { title: "Single identity and institution entry points", status: "Complete", note: "Learner Sign-in, Learner Sign-up, Institution Sign-in, Institution Registration and Invitation Acceptance corrected in the canvas. Registration verification policy and implementation still need separate approval." },
  { title: "Discovery and entitlement language", status: "Complete", note: "Homepage, Discovery and Sign-up distinguish public browsing, account creation and access to individual offerings." },
  { title: "Institution permissions and bulk actions", status: "Complete", note: "Institution previews separate organization scope from personal learning. No advanced bulk actions, CSV imports, role editing or unapproved grants are exposed." },
  { title: "Operations approvals, exports and read-only access", status: "Complete", note: "Approval Center and read-only Audit & Oversight are separate. Viewing does not imply export or approval authority. Protected actions remain gated." },
  { title: "Learning goal targets, templates and risk", status: "Complete", note: "Learning Goals and Dashboard show learner-authored goals without fixed targets, templates or risk labels." },
  { title: "Progress evidence and unsupported proficiency", status: "Complete", note: "Progress and Dashboard use the same recorded evidence. Neither presents a proficiency estimate, earned credential, or unsupported target." },
  { title: "Course overview and enrolment states", status: "Complete", note: "Course Overview distinguishes eligible, active, no-access, restricted, withdrawn and completed-history states. The Lesson Viewer respects the same access state; institution enrolment remains gated." },
  { title: "Lesson and practice separation", status: "Complete", note: "Lesson Viewer keeps the course activity and saved response inside the lesson. Practice lists scenarios before opening a standalone exercise. Neither starts an exam, confirms course completion or exposes gated media." },
  { title: "Institutional enquiry contact and response promise", status: "Complete", note: "Active Operations address shown; unconfirmed response promise removed." },
  { title: "Institution and operations metrics and promises", status: "Complete", note: "The workspace previews show no unsupported proficiency, utilization, live telemetry or SLA claims. Counts on filtered lists refer only to visible samples." },
  { title: "Curriculum and content separation", status: "Complete", note: "Separate Curriculum and Content destinations in the editorial preview follow the Phase 7 boundary. Protected access and actions remain gated for Phase 14A." },
  { title: "Mobile learner navigation and dashboard chart", status: "Complete", note: "The Dashboard chart fits narrow screens. The shared learner header now covers Learning, Course Overview, Lesson Viewer, Practice and Library as well as the earlier learner previews. Separate content and access corrections are tracked independently." },
  { title: "Destructive action text contrast", status: "Complete", note: "Removed the low-contrast credential revocation control from both layouts rather than presenting an unapproved action. The availability state uses dark text on amber." },
  { title: "Mobile filter and tab parity", status: "Complete", note: "Library search and all material filters, including Templates, and Institution Learning Activities filters are shared across viewports. Contributor Submissions remains deferred and untouched." },
] as const;
const completedCorrections = corrections.filter(({ status }) => status === "Complete").length;
const activeCorrections = corrections.filter(({ status }) => status === "In progress").length;
const contact = "care@vocaclin.cv";
const brand = <span className="flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight"><span className="grid size-9 place-items-center rounded-action bg-brand text-white"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-5"><path fill="currentColor" d="M20.5 11.2c0 4-3.7 7.1-8.4 7.1a9.9 9.9 0 0 1-2.1-.2l-4.9 2 .9-4.2a6.5 6.5 0 0 1-2.4-4.7c0-4 3.8-7.2 8.5-7.2s8.4 3.2 8.4 7.2Z"/><path stroke="var(--color-brand)" strokeWidth="1.8" strokeLinecap="round" d="M9.5 11h5m-2.5-2.5v5"/></svg></span>VocaClin</span>;

function PublicHeader({ view, go, account, register }: { view: View; go: (view: View) => void; account: () => void; register: () => void }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const [returnFocus, setReturnFocus] = useState(false);
  useEffect(() => { if (returnFocus) { menu.current?.focus(); setReturnFocus(false); } }, [returnFocus]);
  function close(focus = false) { setOpen(false); if (focus) setReturnFocus(true); }
  return <header className="border-b border-line bg-surface" onKeyDown={(event) => { if (open && event.key === "Escape") close(true); }}>
    <div className={`${wrap} flex min-h-16 items-center justify-between gap-3`}>
      <Link href="#discovery" onClick={(event) => { event.preventDefault(); close(); go("discovery"); }} aria-label="VocaClin learning discovery">{brand}</Link>
      <nav aria-label="Public navigation" className="hidden items-center gap-6 @min-[64rem]:flex">
        <Link href="#discovery" aria-current={view === "discovery" ? "page" : undefined} className={view === "discovery" ? "font-semibold text-brand" : "font-semibold text-muted"} onClick={(event) => { event.preventDefault(); go("discovery"); }}>Explore learning</Link>
        <Link href="#enquiry" aria-current={view === "enquiry" ? "page" : undefined} className={view === "enquiry" ? "font-semibold text-brand" : "font-semibold text-muted"} onClick={(event) => { event.preventDefault(); go("enquiry"); }}>For institutions</Link>
      </nav>
      <div className="hidden gap-3 @min-[64rem]:flex"><Button tone="secondary" onClick={account}>Sign in</Button><Button onClick={register}>Get started</Button></div>
      <ToggleMenu open={open} setOpen={setOpen} menu={menu} />
    </div>
    {open && <nav id="public-menu" aria-label="Public navigation" className={`${wrap} grid gap-1 pb-4 @min-[64rem]:hidden`}>
      <Button tone={view === "discovery" ? "primary" : "secondary"} onClick={() => { close(); go("discovery"); }}>Explore learning</Button>
      <Button tone={view === "enquiry" ? "primary" : "secondary"} onClick={() => { close(); go("enquiry"); }}>For institutions</Button>
      <Button tone="secondary" onClick={account}>Sign in</Button>
    </nav>}
  </header>;
}

function ToggleMenu({ open, setOpen, menu }: { open: boolean; setOpen: (open: boolean) => void; menu: React.RefObject<HTMLButtonElement | null> }) {
  return <IconButton ref={menu} className="@min-[64rem]:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls={open ? "public-menu" : undefined} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} /></IconButton>;
}

function Notice({ children, icon = "info" }: { children: ReactNode; icon?: IconName }) {
  return <div className={`${panel} flex items-start gap-2.5 p-4 text-sm leading-relaxed text-muted`}><Icon name={icon} className="mt-0.5 size-4 shrink-0 text-brand" /><div className="min-w-0">{children}</div></div>;
}
function Field({ title, htmlFor, children, wide }: { title: ReactNode; htmlFor: string; children: ReactNode; wide?: boolean }) {
  return <div className={`grid min-w-0 gap-2 ${wide ? "@min-[64rem]:col-span-2" : ""}`}><label htmlFor={htmlFor} className="font-semibold">{title}</label>{children}</div>;
}
const institutionFeatures: { icon: IconName; title: string; copy: string }[] = [
  { icon: "people", title: "Members and cohorts", copy: "Invite learners and organise them into cohorts." },
  { icon: "list", title: "Assigned learning", copy: "Assign platform-owned programmes and track completion." },
  { icon: "lock", title: "Private examinations", copy: "Run examinations that stay within your organisation." },
];
function Enquiry({ go, preview, privacy }: { go: (view: View) => void; preview: () => void; privacy: () => void }) {
  const [message, setMessage] = useState("");
  function submit(event: FormEvent) { event.preventDefault(); preview(); }
  return <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-8 py-8 @min-[64rem]:grid-cols-[2fr_3.1fr] @min-[64rem]:gap-12 @min-[64rem]:py-16`}>
    <section className="min-w-0">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-sm text-muted"><Link href="#discovery" onClick={(event) => { event.preventDefault(); go("discovery"); }}>Explore learning</Link><span aria-hidden="true">›</span><span aria-current="page">For institutions</span></nav>
      <span className="inline-flex items-center gap-2 rounded-full bg-soft-teal px-3 py-1.5 text-xs font-semibold text-ink"><Icon name="building" className="size-3.5 text-brand" />Institutional enquiry</span>
      <Heading level={1} className="mt-4">Talk to us about supporting your healthcare teams.</Heading>
      <p className="mt-4 text-base leading-relaxed text-muted">Tell us a little about your organisation and what you’d like your healthcare teams to learn.</p>
      <ul className="my-6 grid gap-4">{institutionFeatures.map(({ icon, title, copy }) => <li key={title} className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={icon} /></span><div><strong className="font-semibold">{title}</strong><p className="mt-0.5 text-muted">{copy}</p></div></li>)}</ul>
      <Notice icon="lock">Please do not include any learner or patient information in your message.</Notice>
    </section>
    <section aria-labelledby="enquiry-heading" className={`${panel} min-w-0 p-5 @min-[64rem]:p-8`}>
      <Heading id="enquiry-heading">Your enquiry</Heading>
      <p className="mt-1 text-muted">Fields marked * are required.</p>
      <form onSubmit={submit} className="mt-6 grid gap-x-5 gap-y-5 @min-[64rem]:grid-cols-2">
        <Field title="Organisation name *" htmlFor="org" wide><Input id="org" name="organisation" autoComplete="organization" placeholder="e.g. St Mary’s University Hospital" required /></Field>
        <Field title="Organisation type *" htmlFor="org-type"><Select id="org-type" name="organisationType" defaultValue="" required><option value="" disabled>Select type</option>{["University or college", "Hospital", "Training centre", "Other"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field title="Country *" htmlFor="country"><Input id="country" name="country" autoComplete="country-name" placeholder="Enter country" required /></Field>
        <Field title="Contact person *" htmlFor="contact"><Input id="contact" name="contact" autoComplete="name" placeholder="Full name" required /></Field>
        <Field title={<>Job title <span className="font-normal text-muted">(optional)</span></>} htmlFor="job"><Input id="job" name="job" autoComplete="organization-title" placeholder="e.g. Head of Nursing Education" /></Field>
        <Field title="Work email *" htmlFor="work-email"><Input id="work-email" type="email" name="email" autoComplete="email" placeholder="name@organisation.org" required /></Field>
        <Field title="Approximate number of learners *" htmlFor="learners"><Select id="learners" name="learners" defaultValue="" required><option value="" disabled>Select range</option>{["1–25", "26–100", "101–250", "251 or more", "Not sure yet"].map((item) => <option key={item}>{item}</option>)}</Select></Field>
        <Field title="How can we help? *" htmlFor="message" wide><TextArea id="message" name="message" maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} aria-describedby="message-count" placeholder="Tell us about your team and what you’d like to achieve." required /><span id="message-count" className="justify-self-end text-xs text-muted">{message.length} / 1000</span></Field>
        <div className="@min-[64rem]:col-span-2">
          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-muted"><Input className="mt-0.5" type="checkbox" name="consent" required /> <span>I agree that VocaClin may use these details to respond to my enquiry. *</span></label>
          <Button tone="quiet" className="px-0 underline underline-offset-4" onClick={privacy}>Privacy notice</Button>
        </div>
        <div className="grid gap-3 @min-[64rem]:col-span-2">
          <p className="text-sm text-muted">Prototype only. This form does not send or store your details.</p>
          <div className="flex flex-col gap-2 @min-[64rem]:flex-row-reverse @min-[64rem]:justify-between"><Button type="submit">Preview enquiry</Button><Button tone="secondary" onClick={() => go("discovery")}>Cancel</Button></div>
        </div>
      </form>
    </section>
  </main>;
}

const offerings: { title: string; copy: string; type: "Course" | "Practice"; icon: IconName; duration: string; lessons?: number; skills: string[] }[] = [
  { title: "Ward Vocabulary Essentials", copy: "Core terms for daily ward communication with patients and colleagues.", type: "Course", icon: "book", duration: "6 hours", lessons: 8, skills: ["Vocabulary", "Reading"] },
  { title: "Handover to the Night Shift", copy: "Practise organising information for a structured SBAR handover.", type: "Practice", icon: "chat", duration: "12 min", skills: ["Speaking"] },
  { title: "Understanding Patient Consultations", copy: "Listening skills for accents, pace and everyday patient wording.", type: "Course", icon: "audio", duration: "8 hours", lessons: 10, skills: ["Listening"] },
  { title: "Writing Clear Care Notes", copy: "Structured writing for professional records and emails.", type: "Course", icon: "pen", duration: "5 hours", lessons: 7, skills: ["Writing", "Reading"] },
  { title: "Explaining Next Steps to a Patient", copy: "Practise plain-language explanations and checking understanding.", type: "Practice", icon: "people", duration: "15 min", skills: ["Speaking", "Vocabulary"] },
];
const skills = ["All skills", "Reading", "Listening", "Writing", "Speaking", "Vocabulary"];
const searchCatalog: CatalogItem[] = [...offerings, { title: "Writing mini-assessment", type: "Examination", copy: "A sample public description of a healthcare writing examination covering short messages and handover notes. No questions, attempts or results are shown here.", skills: ["Writing"] }];
function Discovery({ details, account, initialType, go }: { details: (item: (typeof offerings)[number]) => void; account: () => void; initialType: string; go: (view: View) => void }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState(initialType);
  const [skill, setSkill] = useState("All skills");
  const filtered = offerings.filter((item) => (type === "All types" || type === item.type) && (skill === "All skills" || item.skills.includes(skill)) && `${item.title} ${item.copy} ${item.skills.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <main id="screen-main" tabIndex={-1} className={`${wrap} py-8 @min-[64rem]:py-14`}>
    <Heading level={1}>Explore healthcare language learning</Heading>
    <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">Browse published VocaClin courses and practice scenarios. You can explore without an account. To start an activity, you’ll need to sign in and have access to that offering.</p>
    <DesignLink to="public-discovery-search" go={go}>Search learning and examinations →</DesignLink>
    <div className="mt-6 grid gap-3 @min-[64rem]:grid-cols-[1fr_12rem]">
      <div className="relative"><Icon name="search" className="pointer-events-none absolute top-3.5 left-4 size-4 text-muted" /><Input aria-label="Search offerings" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search courses, scenarios or topics" className="pl-10" /></div>
      <Select aria-label="Offering type" value={type} onChange={(event) => setType(event.target.value)}>{["All types", "Course", "Practice"].map((item) => <option key={item}>{item}</option>)}</Select>
    </div>
    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by skill">{skills.map((item) => <Button key={item} tone={skill === item ? "primary" : "secondary"} className="rounded-full" aria-pressed={skill === item} onClick={() => setSkill(item)}>{item}</Button>)}</div>
    <p role="status" className="mt-6 mb-3 text-muted">Showing {filtered.length} {filtered.length === 1 ? "offering" : "offerings"}</p>
    <div className="grid gap-6 @min-[64rem]:grid-cols-3">{filtered.map((item) => <article key={item.title} className={`${panel} flex min-w-0 flex-col gap-4 p-6`}><div className="flex items-start justify-between gap-2"><span className="grid size-10 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={item.icon} /></span><span className="rounded-full bg-soft-teal px-2.5 py-1 text-xs font-semibold text-ink">{item.type}</span></div><div className="flex-1"><Heading level={3}>{item.title}</Heading><p className="mt-1 leading-relaxed text-muted">{item.copy}</p></div><div className="flex flex-wrap items-center gap-3 text-muted"><span className="inline-flex items-center gap-1"><Icon name="clock" />{item.duration}</span>{item.lessons && <span>{item.lessons} lessons</span>}</div><Button tone="secondary" aria-label={`View details: ${item.title}`} onClick={() => details(item)}>View details</Button></article>)}</div>
    {!filtered.length && <div className={`${panel} border-dashed p-6`}><Heading level={3}>No matching offerings</Heading><p className="mt-2 text-muted">Try another search or clear your filters.</p><Button tone="secondary" className="mt-4" onClick={() => { setQuery(""); setType("All types"); setSkill("All skills"); }}>Clear filters</Button></div>}
    <div className="mt-10 grid gap-4 @min-[64rem]:grid-cols-2">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel bg-ink p-6 text-white"><div><Heading level={3}>Already have access?</Heading><p className="mt-1">Sign in to see the learning available to you.</p></div><Button tone="amber" onClick={account}>Sign in</Button></div>
      <Notice>Institution assignments and private examinations are not listed here. Sign in to your authorised organisation context to see what’s been shared with you.</Notice>
    </div>
  </main>;
}

const publicJourney = [
  { title: "Learn", icon: "book", copy: "Explore courses in healthcare vocabulary, reading, listening and writing." },
  { title: "Practise", icon: "chat", copy: "Work through scenarios for everyday healthcare communication." },
  { title: "Assess", icon: "list", copy: "Review assessment instructions and check your submission status." },
  { title: "Reflect", icon: "trend", copy: "Review recorded activity and set your own learning goals." },
] as const;

function Homepage({ go, register, account, privacy }: { go: (view: View) => void; register: () => void; account: () => void; privacy: () => void }) {
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const publicLinks = [["How it works", "#how-it-works"], ["Capabilities", "#capabilities"], ["Explore learning", "#discovery"], ["For institutions", "#enquiry"], ["FAQ", "#faq"]] as const;
  const links = publicLinks.map(([label, href]) => <Link key={href} href={href} className="font-semibold text-muted" onClick={(event) => { setMenu(false); if (href === "#discovery" || href === "#enquiry") { event.preventDefault(); go(href === "#discovery" ? "discovery" : "enquiry"); } }}>{label}</Link>);
  const faq = [
    ["Can I browse without an account?", "Yes. You can browse published courses and practice scenarios. To start an activity, sign in and check whether you have access to it."],
    ["Does creating an account give me access to every course?", "No. Course access depends on your enrolment or eligibility. An institution invitation does not open all learning automatically."],
    ["Can my institution see my personal progress?", "Personal progress is private by default. Institution activity is separate and is available only to authorised people in that institution."],
    ["Does recorded activity indicate a language level?", "No. A record shows learning activity, not a proficiency rating, qualification or external examination prediction."],
  ];
  return <>
    <header className="border-b border-line bg-surface" onKeyDown={(event) => { if (menu && event.key === "Escape") { setMenu(false); toggle.current?.focus(); } }}>
      <div className={`${wrap} flex min-h-16 items-center justify-between gap-3`}>{brand}<nav aria-label="Homepage navigation" className="hidden flex-wrap gap-x-5 @min-[64rem]:flex">{links}</nav><div className="hidden gap-2 @min-[64rem]:flex"><Button tone="secondary" onClick={account}>Sign in</Button><Button onClick={register}>Create an account</Button></div><IconButton ref={toggle} className="@min-[64rem]:hidden" aria-expanded={menu} aria-controls={menu ? "homepage-menu" : undefined} aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}><Icon name={menu ? "close" : "menu"} /></IconButton></div>
      {menu && <nav id="homepage-menu" aria-label="Homepage navigation" className={`${wrap} grid gap-1 border-t border-line py-3 @min-[64rem]:hidden`}>{links}<Button tone="secondary" onClick={account}>Sign in</Button><Button onClick={register}>Create an account</Button></nav>}
    </header>
    <main id="screen-main" tabIndex={-1}>
      <section className="bg-surface"><div className={`${wrap} grid items-center gap-8 py-8 @min-[64rem]:grid-cols-2 @min-[64rem]:gap-12 @min-[64rem]:py-20`}>
        <div className="min-w-0"><span className="inline-flex rounded-full bg-soft-teal px-3 py-1.5 text-xs font-semibold">Healthcare language learning</span>
          <Heading level={1} className="mt-4 @min-[76rem]:text-5xl">Communicate with confidence in healthcare.</Heading>
          <p className="mt-4 max-w-prose text-base leading-relaxed text-muted">Build and practise the language you use with patients, families and colleagues. VocaClin supports individuals and institutions with healthcare-focused learning.</p>
          <div className="mt-6 grid gap-2 @min-[64rem]:flex @min-[64rem]:flex-wrap"><Button onClick={() => go("discovery")}>Explore learning</Button><Button tone="secondary" onClick={() => go("enquiry")}>Enquire for your institution</Button></div>
          <p className="mt-3 leading-relaxed text-muted">Browse without an account. Starting an activity requires sign-in and access to that offering.</p>
        </div>
        <article className="min-w-0 rounded-panel bg-ink p-5 text-white @min-[64rem]:p-8">
          <div className="flex items-center justify-between gap-3 text-soft-teal"><span>Example practice scenario</span><Icon name="chat" className="size-5 shrink-0 text-amber" /></div>
          <Heading className="mt-3 @min-[64rem]:text-2xl">Handover to the night shift</Heading><p className="mt-2 leading-relaxed text-soft-teal">Practise organising information for a structured handover.</p>
          <div className="mt-5 rounded-action bg-white/10 p-4"><p className="font-semibold text-amber">Situation</p><p className="mt-1">You’re preparing a short update for the colleague taking over your shift. What information should you put first?</p></div>
        </article>
      </div></section>
      <section className={`${wrap} py-10 @min-[64rem]:py-16`}><p className="font-semibold text-brand">The challenge</p><Heading className="mt-2">Clear language supports patients and teams.</Heading><div className="mt-5 grid gap-4 @min-[64rem]:grid-cols-3">{[
        ["Specialised vocabulary", "Recognise clinical terms and familiar patient wording.", "book"],
        ["Professional interaction", "Practise clear handovers, explanations and everyday conversations.", "people"],
        ["Evidence of learning", "See what you’ve completed or participated in, where supported.", "trend"],
      ].map(([title, text, icon]) => <article key={title} className={`${panel} p-5`}><span className="mb-3 grid size-10 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={icon as IconName} /></span><Heading level={3}>{title}</Heading><p className="mt-2 text-muted">{text}</p></article>)}</div></section>
      <section id="how-it-works" className="bg-surface"><div className={`${wrap} py-10 @min-[64rem]:py-16`}><p className="font-semibold text-brand">How VocaClin works</p><Heading className="mt-2">One connected learning journey.</Heading><ol className="mt-5 grid gap-3 @min-[64rem]:grid-cols-4">{publicJourney.map(({ title, copy }, i) => <li className={`${panel} flex gap-3 p-4 @min-[64rem]:block`} key={title}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand font-semibold text-white @min-[64rem]:mb-3">{i + 1}</span><div><Heading level={3}>{title}</Heading><p className="mt-1 leading-relaxed text-muted">{copy}</p></div></li>)}</ol></div></section>
      <section id="capabilities" className={`${wrap} grid gap-4 py-10 @min-[64rem]:grid-cols-2 @min-[64rem]:py-16`}>
        <article className={`${panel} p-5 @min-[64rem]:p-6`}><p className="font-semibold text-brand">For individuals</p><Heading className="mt-2">Learn at your own pace.</Heading><p className="mt-3 text-muted">Browse published offerings, then sign in to see what you can start. An account does not enrol you in a course.</p><Button className="mt-5" onClick={register}>Create a VocaClin account</Button></article>
        <article className="rounded-panel bg-ink p-5 text-white @min-[64rem]:p-6"><p className="font-semibold text-amber">For institutions</p><Heading className="mt-2">Support learning across your team.</Heading><p className="mt-3 text-soft-teal">Speak to VocaClin about assigned learning and private examinations. Institution activity is separate from the public catalogue.</p><Button tone="amber" className="mt-5" onClick={() => go("enquiry")}>Enquire for your institution</Button></article>
      </section>
      <section id="faq" className="bg-surface"><div className="mx-auto grid max-w-2xl gap-3 px-4 py-10 @min-[64rem]:py-16"><Heading className="mb-2 @min-[64rem]:text-center">Frequently asked questions</Heading>{faq.map(([question, answer]) => <details key={question} className={`${panel} group px-4`}><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 font-semibold">{question}<span aria-hidden="true" className="group-open:rotate-180">⌄</span></summary><p className="pb-4 leading-relaxed text-muted">{answer}</p></details>)}</div></section>
      <section className="bg-brand text-white"><div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8`}><Heading>Ready to explore healthcare learning?</Heading><Button tone="secondary" onClick={() => go("discovery")}>Browse the catalogue</Button></div></section>
    </main>
    <footer className="bg-admin text-white"><div className={`${wrap} flex flex-wrap items-start justify-between gap-4 py-6`}><div>{brand}<p className="mt-2 text-soft-teal">Healthcare language learning and assessment.</p></div><div className="flex flex-wrap items-center gap-x-4"><Link href="#signin" onClick={(event) => { event.preventDefault(); go("institution-signin"); }}>Institution sign-in</Link><Link href={`mailto:${contact}`}>{contact}</Link><Button tone="secondary" onClick={privacy}>Privacy notice</Button></div></div></footer>
  </>;
}

const learnerNav: { label: string; icon: IconName }[] = [
  { label: "Dashboard", icon: "home" }, { label: "Learning Goals", icon: "target" },
  { label: "Learning", icon: "book" }, { label: "Practice", icon: "chat" },
  { label: "Assessment", icon: "list" }, { label: "Progress", icon: "trend" },
  { label: "Library", icon: "book" },
];

const learnerViews = new Map<string, View>([["Dashboard", "dashboard"], ["Assessment", "assessment"], ["Learning Goals", "goals"], ["Progress", "progress"], ["Learning", "learning"], ["Practice", "practice"], ["Library", "library"]]);

function LearnerShell({ title, section, privacy, children, go }: { title: string; section?: string; privacy: string; children: ReactNode; go: (view: View) => void }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  const mobileNav = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) (current.current ?? mobileNav.current?.querySelector("a, button"))?.focus(); }, [open]);
  function close() { setOpen(false); menu.current?.focus(); }
  function navigation(mobile = false) {
    return <nav aria-label="Learner navigation" className="grid gap-1">
      {learnerNav.map(({ label, icon }) => label === title
        ? <LearnerCurrent key={label} label={label} icon={icon} anchor={mobile ? current : undefined} onSelect={() => { if (mobile) setOpen(false); document.getElementById("screen-main")?.focus(); }} />
        : <Link key={label} href={`#${learnerViews.get(label)}`} ref={mobile && label === section ? current : undefined} aria-current={label === section ? "location" : undefined} className={`rounded-control px-3 font-semibold ${label === section ? "bg-soft-teal text-ink" : "text-muted hover:bg-canvas"}`} onClick={(event) => { event.preventDefault(); const next = learnerViews.get(label); if (mobile) setOpen(false); if (next) go(next); }}><Icon name={icon} className="size-4 shrink-0" />{label}</Link>)}
      {title === "Credentials" && <LearnerCurrent label={title} icon="award" anchor={mobile ? current : undefined} onSelect={() => { if (mobile) setOpen(false); document.getElementById("screen-main")?.focus(); }} />}
      <Link href="#notifications" aria-current={title === "Notifications" ? "page" : undefined} className={`rounded-control px-3 font-semibold ${title === "Notifications" ? "bg-soft-teal text-ink" : "text-muted hover:bg-canvas"}`} onClick={(event) => { event.preventDefault(); setOpen(false); go("notifications"); }}><Icon name="mail" />Notifications</Link>
      {title === "Switch experience" ? <LearnerCurrent label={title} icon="building" anchor={mobile ? current : undefined} onSelect={() => { if (mobile) setOpen(false); document.getElementById("screen-main")?.focus(); }} /> : <Link href="#experiences" className="rounded-control px-3 font-semibold text-muted hover:bg-canvas" onClick={(event) => { event.preventDefault(); setOpen(false); go("experiences"); }}><Icon name="building" />Switch experience</Link>}
    </nav>;
  }
  return <div className="min-h-screen @min-[64rem]:grid @min-[64rem]:grid-cols-[16rem_minmax(0,1fr)]">
    <aside className="hidden min-h-screen flex-col gap-8 border-r border-line bg-surface p-5 @min-[64rem]:flex">
      {brand}{navigation()}
      <div className="mt-auto grid gap-3">
        <div className="flex items-start gap-2 rounded-action bg-soft-teal p-4 text-sm"><Icon name="lock" className="mt-0.5 size-4 shrink-0 text-brand" />{privacy}</div>
        {title === "Profile & Settings" ? <LearnerCurrent label={title} icon="people" onSelect={() => document.getElementById("screen-main")?.focus()} /> : <Button tone="quiet" className="justify-start px-3 text-muted" onClick={() => go("settings")}>Profile &amp; Settings</Button>}
      </div>
    </aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-10 border-b border-line bg-surface" onKeyDown={(event) => { if (open && event.key === "Escape") close(); }}>
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 @min-[64rem]:px-8">
          <div className="flex min-w-0 items-center @min-[64rem]:hidden">{brand}</div>
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-muted @min-[64rem]:flex"><span>Learner</span><span aria-hidden="true">›</span><span aria-current="page" className="font-semibold text-ink">{title}</span></nav>
          <div className="hidden shrink-0 items-center gap-3 @min-[64rem]:flex"><span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-soft-teal text-xs font-bold text-ink">AO</span><div><p className="font-semibold">Amara Okafor</p><p className="text-muted">Registered nurse</p></div></div>
          <IconButton ref={menu} className="shrink-0 rounded-full border-transparent bg-soft-teal text-brand @min-[64rem]:hidden" aria-label={open ? "Close learner menu" : "Open learner menu"} aria-expanded={open} aria-controls="learner-menu" onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} className="size-5" /></IconButton>
        </div>
        <div hidden={!open} ref={mobileNav} id="learner-menu" className="max-h-96 overflow-y-auto border-t border-line p-4 @min-[64rem]:hidden">{navigation(true)}{title === "Profile & Settings" ? <LearnerCurrent label={title} icon="people" anchor={current} onSelect={() => { setOpen(false); document.getElementById("screen-main")?.focus(); }} /> : <Link className="mt-1 w-full rounded-control px-3 font-semibold text-muted hover:bg-canvas" href="#settings" onClick={(event) => { event.preventDefault(); setOpen(false); go("settings"); }}><Icon name="people" />Profile &amp; Settings</Link>}</div>
      </header>
      {children}
    </div>
  </div>;
}

function LearnerCurrent({ label, icon, anchor, onSelect }: { label: string; icon: IconName; anchor?: React.RefObject<HTMLAnchorElement | null>; onSelect: () => void }) {
  return <Link href="#screen-main" ref={anchor} aria-current="page" className="rounded-control bg-soft-teal px-3 font-semibold text-ink" onClick={(event) => { event.preventDefault(); onSelect(); }}><Icon name={icon} className="size-4 text-brand" />{label}</Link>;
}

const wardCourse = "Ward Vocabulary Essentials";
const dailyLesson = "Daily care routines";
const wardLessons = ["Greetings and introductions on the ward", "Describing pain and symptoms", dailyLesson, "Medication and dosage words", "Handover phrases", "Infection control terms", "Patient comfort and needs", "Discharge and follow-up"];
const courseScenarios = {
  eligible: { title: "Eligible to enrol", copy: "Your personal access allows you to enrol in this course. Enrolment is separate from browsing." },
  active: { title: "Enrolled", copy: "Your personal enrolment is active. Open the available lesson to continue." },
  "no-access": { title: "Access required", copy: "You can view the outline, but your current personal access does not allow enrolment." },
  restricted: { title: "Access restricted", copy: "Your enrolment remains on record, but lessons cannot be opened with your current access." },
  withdrawn: { title: "Withdrawn", copy: "Your previous enrolment stays in your history. This example has current personal access and can begin a new enrolment." },
  completed: { title: "Completed · history", copy: "This historical enrolment is read-only. It cannot be restarted or retaken here." },
} as const;
type CourseState = keyof typeof courseScenarios;
const gatedLearnerCopy = "Institution-assigned learning is not available in this personal view.";

function CourseOverview({ state, change, saved, go }: { state: CourseState; change: (state: CourseState) => void; saved: boolean; go: (view: View) => void }) {
  const course = courseScenarios[state];
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const confirmTrigger = useRef<HTMLDivElement>(null);
  const accountState = useRef<HTMLHeadingElement>(null);
  function transition(next: CourseState) {
    change(next);
    setConfirmWithdrawal(false);
    accountState.current?.focus();
  }
  return <>
    <div className="grid items-start gap-5 @min-[76rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`}>
        <span className="inline-flex items-center gap-2 rounded-full bg-soft-teal px-3 py-1.5 text-xs font-semibold"><Icon name="book" /> Personal learning</span>
        <Heading level={1} className="mt-3">{wardCourse}</Heading><p className="mt-2 text-base text-muted">Core terms for daily ward communication with patients and colleagues.</p>
        <section aria-labelledby="course-enrolment" className="mt-5 rounded-action border border-line bg-canvas p-4">
          <Heading level={3} id="course-enrolment"><span ref={accountState} tabIndex={-1}>Enrolment and access</span></Heading>
          <div role="status" className="mt-2"><p className="font-semibold">{course.title}</p><p className="mt-1 leading-relaxed text-muted">{course.copy}</p></div>
          {state === "active" && <Button className="mt-4 w-full @min-[64rem]:w-auto" onClick={() => go("lesson")}>{saved ? "Resume lesson" : "Open lesson"}</Button>}
          {(state === "eligible" || state === "withdrawn") && <Button className="mt-4 w-full @min-[64rem]:w-auto" onClick={() => transition("active")}>{state === "withdrawn" ? "Start a new enrolment" : "Enrol in course"}</Button>}
          {(state === "no-access" || state === "restricted") && <Button tone="secondary" className="mt-4 w-full @min-[64rem]:w-auto" onClick={() => go("learning")}>Back to Learning</Button>}
        </section>
      </section>
      <section className={`${panel} p-5 @min-[64rem]:p-6`}><Heading>About this course</Heading><dl className="mt-3 grid gap-3">
        {[["Skills", "Ward communication and vocabulary"], ["Setting", "Hospital ward"], ["Outline", `${wardLessons.length} lessons`]].map(([label, value]) => <div className="flex flex-wrap justify-between gap-x-3 gap-y-1" key={label}><dt className="text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
      </dl><p className="mt-4 text-muted">{gatedLearnerCopy}</p></section>
    </div>
    <section aria-labelledby="nav-course-outline" className={`${panel} overflow-hidden`}><div className="p-5 @min-[64rem]:p-6"><Heading id="nav-course-outline">Lessons</Heading><p className="mt-1 text-muted">Course outline. Available lessons are linked.</p></div>
      <ol className="divide-y divide-line border-t border-line">{wardLessons.map((label, index) => {
        const open = state === "active" && label === dailyLesson;
        return <li key={label} className={`flex items-center gap-3 px-5 py-3 @min-[64rem]:px-6 ${open ? "bg-soft-teal/55" : ""}`}><span className={`grid size-8 shrink-0 place-items-center rounded-full font-semibold ${open ? "bg-brand text-white" : "bg-canvas text-ink"}`}>{index + 1}</span>{open ? <Link className="min-w-0 font-semibold text-brand underline" href="#lesson" onClick={(event) => { event.preventDefault(); go("lesson"); }}>{label}</Link> : <span className="min-w-0 font-semibold">{label}</span>}</li>;
      })}</ol>
    </section>
    {state === "active" && <section className={`${panel} p-5 @min-[64rem]:p-6`}>
      <Heading level={3}>Manage personal enrolment</Heading>
      {confirmWithdrawal ? <div className="mt-2 max-w-prose"><p className="text-muted">Withdrawing ends this enrolment. Its history is kept, but a new enrolment does not resume this lesson draft.</p><div className="mt-3 flex flex-wrap gap-2"><Button tone="secondary" onClick={() => transition("withdrawn")}>Confirm withdrawal</Button><Button tone="quiet" onClick={() => { setConfirmWithdrawal(false); requestAnimationFrame(() => confirmTrigger.current?.querySelector("button")?.focus()); }}>Keep enrolment</Button></div></div>
        : <div ref={confirmTrigger}><Button tone="quiet" className="mt-1 px-0 underline" onClick={() => setConfirmWithdrawal(true)}>Withdraw from course</Button></div>}
    </section>}
  </>;
}
const learnerNavigationCopy: Record<LearnerNavigationView, { title: string; copy: string; section?: string }> = {
  learning: { title: "Learning", copy: "Courses and lessons published by VocaClin." },
  course: { title: wardCourse, copy: "Core terms for daily ward communication with patients and colleagues.", section: "Learning" },
  lesson: { title: dailyLesson, copy: "Vocabulary for everyday conversations about care routines.", section: "Learning" },
  practice: { title: "Practice", copy: "Self-paced healthcare communication scenarios. Practice is separate from assessment." },
  library: { title: "Library", copy: "Reference materials for your learning." },
};

function LearnerNavigationPreview({ view, go, browse, courseState, changeCourse, lessonDraft, saveLesson, practiceAnswers, changePractice }: {
  view: LearnerNavigationView; go: (view: View) => void; browse: (type: "Course" | "Practice") => void;
  courseState: CourseState; changeCourse: (state: CourseState) => void; lessonDraft: AnswerDraft | null; saveLesson: (draft: AnswerDraft) => void;
  practiceAnswers: PracticeAnswers; changePractice: (value: PracticeAnswers) => void;
}) {
  const { title, copy, section } = learnerNavigationCopy[view];
  const nested = view === "course" || view === "lesson";
  const card = `${panel} min-w-0 p-5 @min-[64rem]:p-6`;
  return <LearnerShell title={title} section={section} privacy="Your personal progress is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto grid w-full max-w-content gap-5 p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:p-8">
      {nested && <Link className="w-fit font-semibold text-brand" href={view === "course" ? "#learning" : "#course"} onClick={(event) => { event.preventDefault(); go(view === "course" ? "learning" : "course"); }}><span aria-hidden="true">←</span>{view === "course" ? "Back to Learning" : wardCourse}</Link>}
      {(view === "learning" || view === "library") && <div><Heading level={1}>{title}</Heading><p className="mt-2 text-base leading-relaxed text-muted">{copy}</p></div>}
      {view === "learning" && <section aria-labelledby="nav-courses" className="grid gap-3">
        <Heading id="nav-courses">Published courses</Heading>
        <div className="grid gap-3 @min-[64rem]:grid-cols-2 @min-[76rem]:grid-cols-3">
          {offerings.filter(({ type }) => type === "Course").map((item) => <article key={item.title} className={card}>
            <span className="mb-3 grid size-10 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={item.icon} /></span>
            <Heading level={3}>{item.title}</Heading><p className="mt-2 text-muted">{item.copy}</p>
            {item.title === wardCourse && <Button tone="secondary" className="mt-4 w-full @min-[64rem]:w-auto" onClick={() => go("course")}>View course outline</Button>}
          </article>)}
        </div>
        <Button tone="quiet" className="w-fit px-0 underline" onClick={() => browse("Course")}>Explore the course catalogue</Button>
      </section>}
      {view === "course" && <CourseOverview state={courseState} saved={lessonDraft !== null} change={changeCourse} go={go} />}
      {view === "lesson" && <LessonViewer key={courseState} state={courseState} saved={lessonDraft} save={saveLesson} go={go} />}
      {view === "practice" && <PracticeWorkspace answers={practiceAnswers} change={changePractice} />}
      {view === "library" && <><Link href="#media-playback" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("media-playback"); }}>View media availability <span aria-hidden="true">→</span></Link><LibraryFilters /></>}
    </main>
  </LearnerShell>;
}

type AnswerDraft = { selected: number | null; checked: boolean };
type PhraseQuestion = { prompt: string; options: readonly string[]; answer: number; explanation: string };
const emptyAnswer: AnswerDraft = { selected: null, checked: false };
const lessonQuestion: PhraseQuestion = {
  prompt: "Which phrase offers a patient help with getting dressed?",
  options: ["Shall I help you get dressed?", "Get dressed now and sit down.", "Your clothes are in the bin."],
  answer: 0, explanation: "“Shall I help you…” offers help and lets the patient choose.",
};
function PhraseCheck({ question, answer, setAnswer, group }: { question: PhraseQuestion; answer: AnswerDraft; setAnswer: (answer: AnswerDraft) => void; group: string }) {
  const [error, setError] = useState(false);
  return <form className="mt-3 grid gap-3" onSubmit={(event) => {
    event.preventDefault();
    if (answer.selected === null) { setError(true); return; }
    setAnswer({ ...answer, checked: true });
  }}>
    <fieldset className="grid min-w-0 gap-2"><legend className="mb-3 font-semibold">{question.prompt}</legend>
      {question.options.map((text, index) => <label key={text} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-control border p-3 ${answer.selected === index ? "border-brand bg-soft-teal" : "border-line bg-surface"}`}><Input name={group} type="radio" value={index} checked={answer.selected === index} onChange={() => { setError(false); setAnswer({ selected: index, checked: false }); }} /><span>{text}</span></label>)}
    </fieldset>
    {error && <p role="alert" className="border-l-4 border-coral pl-3 font-semibold">Choose a phrase before checking.</p>}
    {answer.checked && <div role="status" className={`rounded-control p-3 ${answer.selected === question.answer ? "bg-soft-teal" : "bg-amber/20"}`}><p className="font-semibold">{answer.selected === question.answer ? "That’s right." : "That phrase doesn’t fit."}</p><p className="mt-1 leading-relaxed">{question.explanation}</p></div>}
    <Button type="submit" className="@min-[64rem]:w-fit">Check answer</Button>
  </form>;
}

function LessonViewer({ state, saved, save, go }: { state: CourseState; saved: AnswerDraft | null; save: (value: AnswerDraft) => void; go: (view: View) => void }) {
  const [answer, setAnswer] = useState(saved ?? emptyAnswer);
  if (state !== "active") return <section className={`${panel} p-5 @min-[64rem]:p-6`}><Heading level={1}>Lesson unavailable</Heading><p className="mt-2 text-muted">{courseScenarios[state].copy}</p><Button className="mt-4" onClick={() => go("course")}>Back to course</Button></section>;
  const sections = [["lesson-reading", "Read the dialogue"], ["lesson-terms", "Key terms"], ["lesson-check", "Check your understanding"]];
  return <>
    <section className={`${panel} p-5 @min-[64rem]:p-6`}><p className="font-semibold text-brand">Lesson 3 of {wardLessons.length} · {wardCourse}</p><Heading level={1} className="mt-2">{dailyLesson}</Heading><p className="mt-2 text-muted">Vocabulary for everyday conversations about care routines.{saved ? " Your saved answer was restored." : ""}</p></section>
    <div className="grid items-start gap-5 @min-[76rem]:grid-cols-[minmax(0,2.3fr)_minmax(0,1fr)]">
      <nav aria-label="Lesson outline" className={`${panel} p-4 @min-[76rem]:col-start-2 @min-[76rem]:row-start-1`}><Heading>Lesson outline</Heading><ol className="mt-2 grid gap-1">{sections.map(([target, label], index) => <li key={target}><Link className="w-full rounded-control px-2 font-semibold text-brand hover:bg-soft-teal" href={`#${target}`}><span className="grid size-7 shrink-0 place-items-center rounded-full bg-soft-teal text-ink">{index + 1}</span>{label}</Link></li>)}</ol></nav>
      <div className="grid min-w-0 gap-5 @min-[76rem]:col-start-1 @min-[76rem]:row-start-1">
        <section id="lesson-reading" tabIndex={-1} className={`${panel} scroll-mt-20 p-5 @min-[64rem]:p-6`}><Heading>Morning wash</Heading><p className="mt-2 text-muted">Read how a nurse offers help and gives the patient a choice.</p>
          <div className="mt-4"><Notice icon="audio">Audio is unavailable in this preview. You can read the sample dialogue below.</Notice></div>
          <details className="mt-3 rounded-action border border-line px-4"><summary className="min-h-11 cursor-pointer py-3 font-semibold">Read the dialogue</summary><div className="grid gap-2 pb-4"><p><strong>Nurse:</strong> Would you like some help with your morning wash?</p><p><strong>Patient:</strong> Yes, please. I’d like to wash my face first.</p><p><strong>Nurse:</strong> Of course. Let me know if you’d like any more help.</p></div></details>
        </section>
        <section id="lesson-terms" tabIndex={-1} className={`${panel} scroll-mt-20 p-5 @min-[64rem]:p-6`}><Heading>Key terms</Heading><dl className="mt-4 grid gap-3 @min-[64rem]:grid-cols-2">{[
          ["Morning wash", "Washing the face, hands and body to help a patient feel fresh."], ["Sit up", "Move into a seated position."],
          ["Basin", "A bowl that holds water for washing."], ["Stiff", "Hard to move comfortably."],
        ].map(([term, description]) => <div key={term} className="rounded-control border border-line p-4"><dt className="font-semibold">{term}</dt><dd className="mt-1 text-muted">{description}</dd></div>)}</dl></section>
        <section id="lesson-check" tabIndex={-1} className={`${panel} scroll-mt-20 p-5 @min-[64rem]:p-6`}><Heading>Check your understanding</Heading><p className="mt-2 text-muted">This check is part of the lesson. It is not a separate practice attempt or an assessment.</p><PhraseCheck question={lessonQuestion} answer={answer} setAnswer={setAnswer} group="lesson-phrase" /></section>
        <div className="grid gap-2 @min-[64rem]:flex @min-[64rem]:justify-between"><Button tone="secondary" onClick={() => go("course")}>Back to course</Button><Button onClick={() => { save(answer); go("course"); }}>Save and return to course</Button></div>
        <p className="text-muted">Saving keeps your response in this preview session. It does not mark the lesson or course complete.</p>
      </div>
    </div>
  </>;
}

const practiceScenarios = [
  { id: "handover", title: "Handover to the Night Shift", icon: "chat", copy: "Practise introducing a short, structured update to a colleague.", question: {
    prompt: "Which opening tells your colleague what your update is about?",
    options: ["I have a brief update about the evening handover.", "Have you seen my notebook?", "I’m not sure where to begin."],
    answer: 0, explanation: "The first phrase names the subject of the update before adding detail.",
  } },
  { id: "next-steps", title: "Explaining Next Steps to a Patient", icon: "people", copy: "Use plain language and check that someone understands your explanation.", question: {
    prompt: "Which phrase invites the patient to describe what they understood?",
    options: ["You understood everything, right?", "Just read this later.", "Could you tell me in your own words what happens next?"],
    answer: 2, explanation: "An open question gives the person a chance to explain what they heard.",
  } },
] as const satisfies readonly { id: string; title: string; icon: IconName; copy: string; question: PhraseQuestion }[];
type PracticeAnswers = Partial<Record<(typeof practiceScenarios)[number]["id"], AnswerDraft>>;

function PracticeWorkspace({ answers, change }: { answers: PracticeAnswers; change: (value: PracticeAnswers) => void }) {
  const [selected, setSelected] = useState<(typeof practiceScenarios)[number]["id"] | null>(null);
  const [query, setQuery] = useState("");
  const active = practiceScenarios.find(({ id }) => id === selected);
  const results = practiceScenarios.filter(({ title, copy }) => `${title} ${copy}`.toLowerCase().includes(query.trim().toLowerCase()));
  const focusTarget = useRef<HTMLElement>(null);
  const requestFocus = useRef(false);
  useEffect(() => { if (requestFocus.current) { focusTarget.current?.focus(); requestFocus.current = false; } }, [selected]);
  function open(id: typeof selected) { requestFocus.current = true; setSelected(id); }

  if (active) return <section className={`${panel} max-w-3xl p-5 @min-[64rem]:p-6`}>
    <Button tone="quiet" className="mb-3 px-0 underline" onClick={() => open(null)}>← Back to practice list</Button>
    <div ref={(element) => { focusTarget.current = element; }} tabIndex={-1}><Heading level={1}>{active.title}</Heading></div>
    <p className="mt-2 text-muted">{active.copy} This standalone exercise does not change a lesson or enrolment.</p>
    <div className="mt-5 rounded-action bg-canvas p-4"><PhraseCheck key={active.id} question={active.question} answer={answers[active.id] ?? emptyAnswer} setAnswer={(answer) => change({ ...answers, [active.id]: answer })} group={`practice-${active.id}`} /></div>
    <p className="mt-4 text-muted">Responses stay in this preview session. No score, assessment result, or learning record is created.</p>
  </section>;

  return <>
    <div ref={(element) => { focusTarget.current = element; }} tabIndex={-1}><Heading level={1}>Practice</Heading><p className="mt-2 text-base text-muted">Find self-paced healthcare communication scenarios. Choose a scenario to open it separately from a lesson or an assessment.</p></div>
    <section aria-labelledby="nav-practice" className="grid gap-3">
      <Heading id="nav-practice">Practice scenarios</Heading>
      <div className="max-w-sm"><Field title="Find a scenario" htmlFor="practice-search"><Input id="practice-search" type="search" value={query} placeholder="Search by title or topic" onChange={(event) => setQuery(event.target.value)} /></Field></div>
      <p className="text-muted" role="status">{results.length} {results.length === 1 ? "scenario" : "scenarios"}</p>
      {results.length ? <div className="grid gap-3 @min-[64rem]:grid-cols-2">{results.map((item) => <article key={item.id} className={`${panel} flex min-w-0 flex-col p-5 @min-[64rem]:p-6`}><span className="mb-3 grid size-10 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={item.icon} /></span><Heading level={3}>{item.title}</Heading><p className="mt-2 flex-1 text-muted">{item.copy}</p><Button tone="secondary" className="mt-4 w-full" onClick={() => open(item.id)} aria-label={`Open scenario: ${item.title}`}>Open scenario</Button></article>)}</div>
        : <div className={`${panel} border-dashed p-5`}><Heading level={3}>No matching scenarios</Heading><p className="mt-2 text-muted">Try another title or topic.</p><Button tone="secondary" className="mt-3" onClick={() => setQuery("")}>Clear search</Button></div>}
    </section>
    <Notice icon="lock">{gatedLearnerCopy}</Notice>
  </>;
}

type AssessmentEntry = { title: string; source: string; context: "Platform" | "Institution" | "Personal"; status: "Available" | "Scheduled" | "Submitted" | "Frozen" };
const assessmentEntries: AssessmentEntry[] = [
  { title: examTitle, source: "VocaClin", context: "Platform", status: "Available" },
  { title: "Midterm Communication Exam", source: "St. Mary’s College", context: "Institution", status: "Scheduled" },
  { title: "Listening checkpoint", source: "VocaClin", context: "Platform", status: "Submitted" },
  { title: "Ward handover mock exam", source: "Private to you", context: "Personal", status: "Frozen" },
];
const assessmentContent = {
  Available: { action: "View instructions", copy: "Review the instructions and requirements before starting an attempt.", notice: "This canvas previews the assessment list. It does not load a live exam configuration, start a timer, or create an attempt." },
  Scheduled: { action: "View availability", copy: "This examination is scheduled and cannot be started yet.", notice: "Institution examinations are only available in the authorised institution context." },
  Submitted: { action: "View status", copy: "This sample attempt was submitted.", notice: "Submission confirms receipt only. No score or evaluated feedback is available." },
  Frozen: { action: "View status", copy: "This sample attempt is frozen. It has not been submitted.", notice: "A frozen attempt cannot be continued from this view. The underlying attempt record determines the reason and available actions." },
};
function Assessment({ show, go, attempt }: { show: (overlay: Overlay) => void; go: (view: View) => void; attempt: SampleAttempt | null }) {
  const sampleStatus = attempt?.status === "submitted" ? "Submitted in preview" : attempt ? "In progress" : "Available";
  const sampleAction = attempt?.status === "submitted" ? "View submission status" : attempt ? "Resume sample attempt" : "View instructions";
  const sampleDestination = attempt?.status === "submitted" ? "exam-review" : attempt ? "exam-attempt" : "exam-detail";
  function inspect(item: AssessmentEntry) {
    if (item.title === examTitle) { go(sampleDestination); return; }
    const { copy, notice } = assessmentContent[item.status];
    show({ title: item.title, copy, notice });
  }
  function badge(status: AssessmentEntry["status"]) {
    return <span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold text-ink ${status === "Scheduled" || status === "Frozen" ? "bg-amber/35" : "bg-soft-teal"}`}>{status}</span>;
  }
  function statusFor(item: AssessmentEntry) {
    return item.title === examTitle && attempt ? <span className="inline-flex w-fit rounded-full bg-soft-teal px-2.5 py-1 text-xs font-semibold text-ink">{sampleStatus}</span> : badge(item.status);
  }
  function action(item: AssessmentEntry) {
    const label = item.title === examTitle ? sampleAction : assessmentContent[item.status].action;
    return <Button tone="secondary" className="w-full @min-[76rem]:w-auto" aria-label={`${label}: ${item.title}`} onClick={() => inspect(item)}>{label}</Button>;
  }
  return <LearnerShell title="Assessment" privacy="Your personal practice stays private." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto w-full max-w-content p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:p-8">
      <Heading level={1}>Assessment</Heading>
      <p className="mt-2 text-base leading-relaxed text-muted">Find examinations, review availability, and check your attempt status.</p>
      <div className="mt-2 flex flex-wrap gap-x-5">
        <Link href="#private-exams" className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("private-exams"); }}>Personal examinations <span aria-hidden="true">→</span></Link>
        <Link href="#placement-introduction" className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("placement-introduction"); }}>Placement options <span aria-hidden="true">→</span></Link>
        <Link href="#learner-results" className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("learner-results"); }}>Results and attempt status <span aria-hidden="true">→</span></Link>
      </div>
      <section aria-labelledby="featured-assessment" className="mt-6 flex flex-col gap-5 rounded-panel bg-ink p-5 text-white @min-[64rem]:flex-row @min-[64rem]:items-center @min-[64rem]:justify-between @min-[64rem]:p-8">
        <div><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"><Icon name="list" />{sampleStatus}</span>
          <Heading id="featured-assessment" className="mt-3 @min-[64rem]:text-2xl">{examTitle}</Heading>
          <p className="mt-2 max-w-prose leading-relaxed text-soft-teal">{attempt?.status === "submitted" ? "This sample attempt was submitted in the canvas. No score is available." : attempt ? "Resume with the responses saved in this open canvas." : "Review the instructions and try an untimed sample before previewing submission."}</p>
        </div>
        <Button tone="amber" className="shrink-0" onClick={() => go(sampleDestination)}>{sampleAction}</Button>
      </section>
      <div className="mt-6 grid gap-6 @min-[76rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] @min-[76rem]:items-start">
        <section aria-labelledby="your-assessments" className={`${panel} min-w-0 p-4 @min-[64rem]:p-6`}>
          <Heading id="your-assessments">Your assessments</Heading>
          <p className="mt-1 text-muted">Sample assessments and attempt statuses.</p>
          <table className="mt-4 hidden w-full table-fixed text-left @min-[76rem]:table">
            <thead className="border-b border-line text-muted"><tr><th scope="col" className="w-4/12 py-3 pr-3 font-semibold">Assessment</th><th scope="col" className="w-3/12 py-3 pr-3 font-semibold">Source</th><th scope="col" className="w-2/12 py-3 pr-3 font-semibold">Status</th><th scope="col" className="w-3/12 py-3 text-right font-semibold">Action</th></tr></thead>
            <tbody className="divide-y divide-line">{assessmentEntries.map((item) => <tr key={item.title}><th scope="row" className="py-4 pr-3 align-middle font-semibold">{item.title}</th><td className="py-4 pr-3 align-middle">{item.source}<p className="mt-0.5 text-muted">{item.context}</p></td><td className="py-4 pr-3 align-middle">{statusFor(item)}</td><td className="py-4 text-right align-middle">{action(item)}</td></tr>)}</tbody>
          </table>
          <ul className="mt-4 grid gap-3 @min-[76rem]:hidden">{assessmentEntries.map((item) => <li key={item.title} className="rounded-action border border-line p-4"><div className="flex flex-wrap items-start justify-between gap-2"><Heading level={3} className="min-w-0 flex-1">{item.title}</Heading>{statusFor(item)}</div><p className="mt-2 mb-4 text-muted">{item.source} · {item.context}</p>{action(item)}</li>)}</ul>
        </section>
        <aside aria-labelledby="before-begin" className={`${panel} p-5 @min-[64rem]:p-6`}>
          <Heading id="before-begin">Before you begin</Heading>
          <ul className="mt-4 grid gap-4 leading-relaxed">
            <li className="flex gap-3"><Icon name="clock" className="mt-1 size-4 shrink-0 text-brand" /><span>Check the instructions for timing, attempt limits, and when an attempt counts.</span></li>
            <li className="flex gap-3"><Icon name="audio" className="mt-1 size-4 shrink-0 text-brand" /><span>Use headphones if the assessment instructions require audio.</span></li>
            <li className="flex gap-3"><Icon name="lock" className="mt-1 size-4 shrink-0 text-brand" /><span>Institution exams are restricted to their authorised institution context.</span></li>
          </ul>
        </aside>
      </div>
    </main>
  </LearnerShell>;
}

function Placement({ go }: { go: (view: View) => void }) {
  return <LearnerShell title="Placement" section="Assessment" privacy="Your personal learning activity is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto grid w-full max-w-content gap-5 px-4 py-6 @min-[64rem]:max-w-3xl @min-[64rem]:px-8 @min-[64rem]:py-10">
      <nav aria-label="Placement breadcrumb" className="flex flex-wrap items-center gap-2 text-muted"><Link href="#assessment" onClick={(event) => { event.preventDefault(); go("assessment"); }}>Assessment</Link><span aria-hidden="true">›</span><span aria-current="page" className="font-semibold text-ink">Placement</span></nav>
      <div><span className="inline-flex rounded-full bg-amber/35 px-3 py-1 text-xs font-semibold">Not available</span><Heading level={1} className="mt-3">Placement</Heading><p className="mt-2 text-base leading-relaxed text-muted">You don’t need placement to choose a learning goal or explore learning.</p></div>
      <section className="rounded-panel bg-ink p-5 text-white @min-[64rem]:p-6"><Heading>What you can do now</Heading><ul className="mt-3 grid gap-3 text-soft-teal">{["Set a goal based on what you want to work on.", "Browse published learning and check access before starting.", "Review the activity you’ve already recorded."].map((item) => <li className="flex items-start gap-2" key={item}><Icon name="check" className="mt-1 size-4 shrink-0 text-amber" />{item}</li>)}</ul></section>
      <Notice icon="lock">Placement is not available. No placement attempt, level estimate, or qualification is issued here.</Notice>
      <div className="flex flex-wrap gap-2"><Button onClick={() => go("goals")}>Go to learning goals</Button><Button tone="secondary" onClick={() => go("discovery")}>Explore learning</Button><Button tone="secondary" onClick={() => go("placement-introduction")}>View placement options</Button></div>
    </main>
  </LearnerShell>;
}

function Feedback({ go }: { go: (view: View) => void }) {
  const entries = assessmentEntries.filter(({ status }) => status === "Submitted" || status === "Frozen");
  const [selected, setSelected] = useState(entries[0].title);
  const entry = entries.find(({ title }) => title === selected) ?? entries[0];
  const submitted = entry.status === "Submitted";
  return <LearnerShell title="Feedback" section="Assessment" privacy="Your personal progress is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto w-full max-w-content p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:p-8">
      <div className="flex flex-col gap-4 @min-[64rem]:flex-row @min-[64rem]:items-end @min-[64rem]:justify-between"><div><Heading level={1}>Feedback</Heading><p className="mt-2 text-base text-muted">Check an attempt’s status. Evaluated feedback is not available.</p></div><div className="min-w-0 @min-[64rem]:w-64"><Field title="Assessment attempt" htmlFor="feedback-attempt"><Select id="feedback-attempt" value={selected} onChange={(event) => setSelected(event.target.value)}>{entries.map(({ title }) => <option key={title}>{title}</option>)}</Select></Field></div></div>
      <div className="mt-6 grid gap-5 @min-[76rem]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section aria-labelledby="feedback-attempt-status" className={`${panel} grid content-start gap-3 p-5 @min-[64rem]:p-6`}><Heading id="feedback-attempt-status">Attempt status</Heading><div role="status"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${submitted ? "bg-soft-teal" : "bg-amber/35"}`}>{entry.status}</span><p className="mt-2 font-semibold">{entry.title}</p><p className="mt-1 text-muted">{entry.source} · {entry.context}</p></div></section>
        <section aria-labelledby="feedback-availability" className={`${panel} grid content-start gap-4 p-5 @min-[64rem]:p-6`}><Heading id="feedback-availability">No evaluated feedback</Heading><p className="leading-relaxed text-muted">{submitted ? "This sample submission was received. That does not count as an evaluation or establish a language level." : "This sample attempt is frozen and has not been submitted. It does not create a result."}</p><Button tone="secondary" className="@min-[64rem]:w-fit" onClick={() => go("assessment")}>Return to assessments</Button></section>
      </div>
      <Link href="#learner-results" className="mt-4 font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("learner-results"); }}>View results and attempt records <span aria-hidden="true">→</span></Link>
    </main>
  </LearnerShell>;
}

const goalReferences = {
  learning: [
    { id: "patient-consultations", title: "Understanding Patient Consultations" },
    { id: "clear-care-notes", title: "Writing Clear Care Notes" },
  ],
  evidence: [{ id: "care-routines", title: "Daily care routines — lesson completed" }],
};
type Goal = { id: string; name: string; date: string; learning: string; evidence: string };
const emptyGoal: Omit<Goal, "id"> = { name: "", date: "", learning: "", evidence: "" };
const initialGoals: Goal[] = [
  { ...emptyGoal, id: "patient-communication", name: "Make my explanations clearer for patients", learning: "patient-consultations" },
  { ...emptyGoal, id: "documentation", name: "Write clearer clinical notes", learning: "clear-care-notes", evidence: "care-routines" },
  { ...emptyGoal, id: "handover", name: "Organise my shift handover" },
];
const dateLabel = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

function GoalReference({ kind, value }: { kind: "learning" | "evidence"; value: string }) {
  const title = goalReferences[kind].find((item) => item.id === value)?.title;
  return <div className="flex items-start gap-3 rounded-control bg-canvas px-3 py-2.5">
    <Icon name={kind === "learning" ? "book" : "list"} className="mt-0.5 size-4 shrink-0 text-brand" />
    <div className="min-w-0"><dt className="font-semibold">{kind === "learning" ? "Linked learning" : "Linked evidence"}</dt><dd className="mt-0.5 wrap-anywhere text-muted">{title ?? (kind === "learning" ? "No learning linked" : "No evidence linked")}</dd></div>
  </div>;
}

function LearningGoals({ goals, save, go }: { goals: Goal[]; save: (goal: Goal) => void; go: (view: View) => void }) {
  const [draft, setDraft] = useState(emptyGoal);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nameField = useRef<HTMLInputElement>(null);
  const focusGoal = useRef<string | null>(null);
  const newGoal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusGoal.current) {
      document.getElementById(`goal-${focusGoal.current}`)?.focus();
      focusGoal.current = null;
    }
  }, [goals]);
  function change(field: keyof typeof emptyGoal, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "name") setError("");
  }
  function start(goal?: Goal) {
    setEditing(goal?.id ?? null);
    if (goal || editing) setDraft(goal ?? emptyGoal);
    setError("");
    setNotice("");
    nameField.current?.focus();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError("Enter a goal name.");
      nameField.current?.focus();
      return;
    }
    const id = editing ?? crypto.randomUUID();
    focusGoal.current = id;
    save({ ...draft, name, id });
    setNotice(editing ? "Goal updated in this preview." : "Goal added to this preview.");
    setDraft(emptyGoal);
    setEditing(null);
    setError("");
  }
  function cancel() {
    const origin = editing ? document.getElementById(`goal-${editing}`) : newGoal.current?.querySelector("button");
    setDraft(emptyGoal);
    setEditing(null);
    setError("");
    origin?.focus();
  }
  return <LearnerShell title="Learning Goals" privacy="Your personal goals are private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto w-full max-w-content p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:p-8">
      <div className="flex flex-col gap-4 @min-[64rem]:flex-row @min-[64rem]:items-center @min-[64rem]:justify-between">
        <div><Heading level={1}>Learning Goals</Heading><p className="mt-2 text-base leading-relaxed text-muted">Set your own goals. Link learning or evidence you have access to when it helps.</p></div>
        <div ref={newGoal}><Button className="w-full @min-[64rem]:w-auto" onClick={() => start()}><span aria-hidden="true" className="text-lg leading-none">+</span> New goal</Button></div>
      </div>
      <Link href="#learning-path" className="mt-2 font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("learning-path"); }}>View learning path and prerequisites <span aria-hidden="true">→</span></Link>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <Heading id="my-goals">Your goals <span className="ml-1 font-sans text-sm font-semibold text-muted">({goals.length})</span></Heading>
        <span className="flex items-center gap-1.5 text-sm text-muted"><Icon name="lock" />Private by default</span>
      </div>
      <p role="status" className={notice ? "mt-4 rounded-control bg-soft-teal px-4 py-3 text-ink" : "sr-only"}>{notice}</p>
      <div className="mt-6 grid items-start gap-6 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="my-goals" className="grid min-w-0 gap-4">
          {goals.length === 0 && <div className={`${panel} border-dashed p-6`}><Heading level={3}>No goals yet</Heading><p className="mt-2 text-muted">Start by naming something you want to work on.</p><Button tone="secondary" className="mt-4" onClick={() => start()}>Create a goal</Button></div>}
          {goals.map((goal) => <article id={`goal-${goal.id}`} tabIndex={-1} key={goal.id} className={`${panel} scroll-mt-20 p-5 @min-[64rem]:p-6`}>
            <Heading level={3} className="wrap-anywhere">{goal.name}</Heading>
            {goal.date && <p className="mt-2 flex items-center gap-2 text-muted"><Icon name="clock" />Target date: <time dateTime={goal.date}>{dateLabel.format(new Date(goal.date))}</time></p>}
            <dl className="mt-4 grid gap-2 @min-[76rem]:grid-cols-2"><GoalReference kind="learning" value={goal.learning} /><GoalReference kind="evidence" value={goal.evidence} /></dl>
            <Button tone="secondary" className="mt-4 w-full @min-[64rem]:w-auto" aria-label={`Edit goal: ${goal.name}`} onClick={() => start(goal)}>Edit goal</Button>
          </article>)}
        </section>
        <section aria-labelledby="goal-form-title" className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`}>
          <Heading id="goal-form-title">{editing ? "Edit goal" : "Create a goal"}</Heading>
          <form onSubmit={submit} noValidate className="mt-4 grid gap-4">
            <Field title="Goal name *" htmlFor="goal-name"><Input ref={nameField} id="goal-name" className="scroll-mt-24" value={draft.name} maxLength={120} required aria-invalid={!!error} aria-describedby={error ? "goal-name-error" : undefined} placeholder="e.g. Explain next steps more clearly" onChange={(event) => change("name", event.target.value)} />
              {error && <p id="goal-name-error" className="border-l-4 border-coral pl-2 font-semibold text-ink">{error}</p>}</Field>
            <Field title="Target date (optional)" htmlFor="goal-date"><Input id="goal-date" type="date" value={draft.date} onChange={(event) => change("date", event.target.value)} /></Field>
            <Field title="Link learning (optional)" htmlFor="goal-learning"><Select id="goal-learning" value={draft.learning} onChange={(event) => change("learning", event.target.value)}><option value="">No learning selected</option>{goalReferences.learning.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</Select></Field>
            <Field title="Link evidence (optional)" htmlFor="goal-evidence"><Select id="goal-evidence" value={draft.evidence} onChange={(event) => change("evidence", event.target.value)}><option value="">No evidence selected</option>{goalReferences.evidence.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</Select></Field>
            <p className="text-muted">Linked items are examples. Changes stay in this preview until you reload.</p>
            <div className="flex flex-wrap gap-2"><Button type="submit" className="flex-1">{editing ? "Save changes" : "Save goal"}</Button>{(editing || Object.values(draft).some(Boolean)) && <Button tone="secondary" onClick={cancel}>Cancel</Button>}</div>
          </form>
        </section>
      </div>
    </main>
  </LearnerShell>;
}

type ProgressRecord = { id: string; title: string; source: string; kind: "Reading participation" | "Activity completed"; date: Date; state: "recorded" | "unchecked" | "unresolved" };
const progressRanges = [{ label: "3 months", months: 3 }, { label: "6 months", months: 6 }, { label: "All time", months: 0 }];
function sampleProgress(): ProgressRecord[] {
  const today = new Date();
  const fixtures = [
    { id: "handover", title: "Organising a shift handover", source: "Ward communication practice", kind: "Activity completed", days: 2, state: "unchecked" },
    { id: "wording", title: "Explaining next steps to a patient", source: "Patient communication practice", kind: "Activity completed", days: 5, state: "unresolved" },
    { id: "routines", title: "Daily care routines", source: "Ward Vocabulary Essentials", kind: "Activity completed", days: 1, state: "recorded" },
    { id: "notes", title: "Reading a structured care note", source: "Writing Clear Care Notes", kind: "Reading participation", days: 4, state: "recorded" },
    { id: "greetings", title: "Greetings and introductions on the ward", source: "Ward Vocabulary Essentials", kind: "Reading participation", days: 125, state: "recorded" },
    { id: "plain", title: "Using plain language in a consultation", source: "Patient communication practice", kind: "Activity completed", days: 215, state: "recorded" },
  ] satisfies (Omit<ProgressRecord, "date"> & { days: number })[];
  return fixtures.map(({ days, ...item }) => {
    const date = new Date(today);
    date.setDate(date.getDate() - days);
    return { ...item, date };
  });
}
const progressDate = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const newestFirst = (a: ProgressRecord, b: ProgressRecord) => b.date.getTime() - a.date.getTime();
const dayShort = new Intl.DateTimeFormat("en", { weekday: "short" });
const dayLong = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" });

function ActivityWeek({ records }: { records: ProgressRecord[] }) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index);
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return { date, count: records.filter((item) => item.state === "recorded" && item.date >= date && item.date < end).length };
  });
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(1, ...days.map((item) => item.count));
  return <section className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`} aria-labelledby="activity-week">
    <Heading id="activity-week">Last 7 days</Heading>
    <p className="mt-1 text-muted">{total} recorded {total === 1 ? "activity" : "activities"} · counts by day</p>
    <dl className="mt-4 grid grid-cols-7 gap-1 @min-[64rem]:gap-2">{days.map(({ date, count }) => <div key={date.toISOString()} className="grid min-w-0 grid-rows-[auto_1fr_auto] gap-1 text-center">
      <dt className="row-start-3 text-xs font-semibold text-muted"><span aria-hidden="true">{dayShort.format(date)}</span><span className="sr-only">{dayLong.format(date)}</span></dt>
      <dd className="row-span-2 row-start-1 grid gap-1 text-xs font-semibold tabular-nums">{count}<div aria-hidden="true" className="flex h-14 items-end overflow-hidden rounded-control bg-soft-teal"><div className="w-full bg-brand" style={{ height: `${(count / max) * 100}%` }} /></div></dd>
    </div>)}</dl>
    {!total && <p className="mt-3 text-muted">No activity was recorded in this period.</p>}
  </section>;
}

function LearnerDashboard({ goals, records, go, browse }: { goals: Goal[]; records: ProgressRecord[]; go: (view: View) => void; browse: (type: "Course" | "Practice") => void }) {
  const recorded = records.filter(({ state }) => state === "recorded").sort(newestFirst);
  const links = [["Explore courses", "Browse the published catalogue.", () => browse("Course"), "book"], ["Explore practice", "Find healthcare communication scenarios.", () => browse("Practice"), "chat"], ["Check assessment status", "Review instructions and submissions.", () => go("assessment"), "list"]] as const;
  return <LearnerShell title="Dashboard" privacy="Your personal progress is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto grid w-full max-w-content gap-5 p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:gap-6 @min-[64rem]:p-8">
      <div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-soft-teal font-semibold @min-[64rem]:hidden">AO</span><div><Heading level={1}>Welcome, Amara</Heading><p className="mt-1 text-muted">Your learning goals and recorded activity.</p></div></div>
      <section className="rounded-panel bg-ink p-5 text-white @min-[64rem]:p-8"><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"><Icon name="chat" className="size-4 shrink-0 text-amber" /> Example practice scenario</span><Heading className="mt-3 @min-[64rem]:text-2xl">Handover to the night shift</Heading><p className="mt-2 max-w-prose leading-relaxed text-soft-teal">Explore a scenario about organising information for a structured handover.</p><Button tone="amber" className="mt-5 w-full @min-[64rem]:w-auto" onClick={() => browse("Practice")}>Browse practice scenarios</Button></section>
      <div className="grid items-start gap-5 @min-[76rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <section aria-labelledby="dashboard-goals" className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`}><div className="flex flex-wrap items-center justify-between gap-2"><Heading id="dashboard-goals">Your learning goals</Heading><Button tone="quiet" className="px-2" onClick={() => go("goals")}>Manage goals</Button></div>
            {goals.length ? <ul className="mt-2 divide-y divide-line">{goals.map((goal) => <li key={goal.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"><span className="min-w-0 wrap-anywhere font-semibold">{goal.name}</span>{goal.date && <time className="text-muted" dateTime={goal.date}>Target date: {dateLabel.format(new Date(goal.date))}</time>}</li>)}</ul> : <p className="mt-3 text-muted">No goals yet. Add one when you know what you’d like to work on.</p>}
          </section>
          <ActivityWeek records={records} />
        </div>
        <section className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`} aria-labelledby="recorded-summary"><Heading id="recorded-summary">Recorded learning</Heading><p className="mt-1 text-muted">All-time activity in this preview.</p><dl className="mt-3 divide-y divide-line">{(["Activity completed", "Reading participation"] as const).map((kind) => <div key={kind} className="flex items-baseline justify-between gap-3 py-3"><dt className="text-muted">{kind === "Activity completed" ? "Activities completed" : "Reading participation records"}</dt><dd className="font-heading text-xl font-bold">{recorded.filter((item) => item.kind === kind).length}</dd></div>)}</dl><p className="mt-2 text-muted">Counts describe activity, not language ability.</p><Button tone="secondary" className="mt-4 w-full" onClick={() => go("progress")}>View progress</Button></section>
      </div>
      <div className="grid items-start gap-5 @min-[76rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className={`${panel} p-5 @min-[64rem]:p-6`} aria-labelledby="dashboard-next"><Heading id="dashboard-next">Explore what’s next</Heading><div className="mt-3 grid gap-2 @min-[76rem]:grid-cols-3">{links.map(([label, copy, action, icon]) => <Button tone="secondary" className="min-w-0 justify-start gap-3 p-3 text-left @min-[76rem]:flex-col @min-[76rem]:items-start" key={label} onClick={action}><span className="grid size-10 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={icon} className="size-5" /></span><span className="min-w-0"><span className="block">{label}</span><span className="mt-1 block font-normal text-muted">{copy}</span></span></Button>)}</div></section>
        <section className={`${panel} p-5 @min-[64rem]:p-6`} aria-labelledby="recent-activity"><Heading id="recent-activity">Recent activity</Heading>{recorded.length ? <ul className="mt-3 grid gap-3">{recorded.slice(0, 3).map((item) => <li key={item.id} className="flex items-start gap-2"><Icon name={item.kind === "Activity completed" ? "check" : "book"} className="mt-1 size-4 shrink-0 text-brand" /><div><p className="font-semibold">{item.title}</p><time className="text-muted" dateTime={item.date.toISOString()}>{progressDate.format(item.date)}</time></div></li>)}</ul> : <p className="mt-3 text-muted">No activity recorded yet.</p>}</section>
      </div>
    </main>
  </LearnerShell>;
}

function LearnerOnboarding({ go }: { go: (view: View) => void }) {
  const [choosing, setChoosing] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  function changeStep(next: boolean) {
    setChoosing(next);
    heading.current?.focus();
  }
  return <>
    <header className="border-b border-line bg-surface"><div className={`${wrap} flex min-h-16 items-center justify-between gap-2`}>{brand}<Button tone="quiet" onClick={() => go("dashboard")}>Skip for now</Button></div></header>
    <main id="screen-main" tabIndex={-1} className="mx-auto w-full max-w-2xl px-4 py-6 @min-[64rem]:py-10">
      <div className="flex justify-between gap-3 font-semibold text-muted"><span>Step {choosing ? 2 : 1} of 2</span><span>{choosing ? "Next step" : "Welcome"}</span></div>
      <div aria-hidden="true" className="mt-2 h-2 rounded-full bg-soft-teal"><div className={`h-full rounded-full bg-brand ${choosing ? "w-full" : "w-1/2"}`} /></div>
      <section className={`${panel} mt-5 grid gap-4 p-5 @min-[64rem]:p-8`}><div ref={heading} tabIndex={-1}><Heading level={1}>{choosing ? "Choose where to start" : "Welcome to VocaClin, Amara"}</Heading></div>
        <p className="text-base leading-relaxed text-muted">{choosing ? "Choose an optional next step, or go straight to your dashboard." : "Explore healthcare language learning, from courses and practice to personal goals."}</p>
        {choosing ? <div className="grid gap-2"><Button onClick={() => go("discovery")}>Explore published learning</Button><Button tone="secondary" onClick={() => go("goals")}>Set a learning goal</Button><Button tone="secondary" onClick={() => go("dashboard")}>Go to dashboard</Button></div> : <div className="grid gap-3 @min-[64rem]:grid-cols-2">{publicJourney.map(({ title, icon, copy }) => <article key={title} className="rounded-action border border-line p-4"><Icon name={icon} className="size-5 text-brand" /><Heading level={3} className="mt-2">{title}</Heading><p className="mt-2 text-muted">{copy}</p></article>)}</div>}
        <Notice icon="lock">Your personal goals and progress are private by default. Browsing does not enrol you in a course.</Notice>
      </section>
      <div className="mt-4 grid gap-2 @min-[64rem]:flex @min-[64rem]:justify-end">{choosing ? <Button tone="secondary" onClick={() => changeStep(false)}>Back</Button> : <Button onClick={() => changeStep(true)}>Continue</Button>}</div>
    </main>
  </>;
}

function LearnerSettings({ go, show }: { go: (view: View) => void; show: (overlay: Overlay) => void }) {
  return <LearnerShell title="Profile & Settings" privacy="Your personal progress is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto grid w-full max-w-content gap-5 px-4 py-6 @min-[64rem]:max-w-3xl @min-[64rem]:px-8 @min-[64rem]:py-10">
      <div><Heading level={1}>Profile &amp; Settings</Heading><p className="mt-2 text-muted">Review your profile, sign-in and learning preferences.</p></div>
      <section className={`${panel} p-5 @min-[64rem]:p-6`}><Heading>Profile</Heading><div className="mt-3 flex items-center gap-3 rounded-control bg-canvas p-3"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-soft-teal font-semibold">AO</span><div><p className="font-semibold">Amara Okafor</p><p className="text-muted">Registered nurse</p></div></div></section>
      <section className={`${panel} grid gap-3 p-5 @min-[64rem]:p-6`}><Heading>VocaClin account and sign-in</Heading><p className="text-muted">Use the same account for personal and institution learning.</p><dl className="grid gap-2 rounded-control bg-canvas p-3"><div className="flex flex-wrap justify-between gap-2"><dt>Email</dt><dd className="font-semibold">{maskedInviteEmail}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Sign-in provider</dt><dd className="font-semibold">Clerk</dd></div></dl><Button tone="secondary" className="@min-[64rem]:w-fit" onClick={() => show({ title: "Manage your VocaClin account", copy: "The live product uses Clerk to manage sign-in details.", notice: "No account settings can be changed in this preview." })}>Manage sign-in</Button></section>
      <Link href="#session" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("session"); }}>Preview session warning and reauthentication</Link>
      <section className={`${panel} grid gap-3 p-5 @min-[64rem]:p-6`}><Heading>Institution connection</Heading><div className="flex items-center gap-3 rounded-control bg-canvas p-3"><Icon name="building" className="size-5 shrink-0 text-brand" /><div><p className="font-semibold">{invitedInstitution}</p><p className="text-muted">Sample membership</p></div></div><Notice icon="lock">Institution membership and personal learning are separate. This preview does not change access or sharing.</Notice></section>
      <section className={`${panel} grid gap-2 p-5 @min-[64rem]:p-6`}><Heading>Privacy and sharing</Heading><p className="text-muted">Review consent availability and data request options. Nothing is submitted here.</p><Link href="#privacy-requests" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("privacy-requests"); }}>View privacy, consent and data requests <span aria-hidden="true">→</span></Link></section>
      <section className={`${panel} grid gap-3 p-5 @min-[64rem]:p-6`}><Heading>Learning preferences</Heading><dl><dt className="font-semibold">Course language</dt><dd className="mt-1 text-muted">English</dd></dl><Notice>Placement is not available. You don’t need a placement result to set a learning goal.</Notice><Button tone="secondary" className="@min-[64rem]:w-fit" onClick={() => go("goals")}>View learning goals</Button></section>
    </main>
  </LearnerShell>;
}

function Progress({ records, sync, go }: { records: ProgressRecord[]; sync: () => void; go: (view: View) => void }) {
  const [months, setMonths] = useState(3);
  const [status, setStatus] = useState("");
  const now = new Date();
  const limit = new Date(now.getFullYear(), now.getMonth() - months, 1);
  const lastDay = new Date(limit.getFullYear(), limit.getMonth() + 1, 0).getDate();
  limit.setDate(Math.min(now.getDate(), lastDay));
  const inRange = records.filter((item) => !months || item.date >= limit);
  const evidence = inRange.filter((item) => item.state === "recorded").sort(newestFirst);
  const checks = records.filter((item) => item.state !== "recorded");
  const unchecked = checks.filter((item) => item.state === "unchecked").length;
  const stats = [
    { label: "Activities completed", value: evidence.filter((item) => item.kind === "Activity completed").length, icon: "check" as const },
    { label: "Reading participation records", value: evidence.filter((item) => item.kind === "Reading participation").length, icon: "book" as const },
  ];
  function checkSources() {
    sync();
    setStatus(unchecked ? `${unchecked} ${unchecked === 1 ? "sample record added" : "sample records added"}. Unresolved sources were not counted as evidence.` : "No new evidence in the preview. Unresolved sources still lack an approved match.");
  }
  return <LearnerShell title="Progress" privacy="Your personal progress is private by default." go={go}>
    <main id="screen-main" tabIndex={-1} className="mx-auto w-full max-w-content p-4 pb-10 @min-[64rem]:max-w-page @min-[64rem]:p-8">
      <div className="flex flex-col gap-4 @min-[64rem]:flex-row @min-[64rem]:items-end @min-[64rem]:justify-between">
        <div><Heading level={1}>Progress</Heading><p className="mt-2 text-base leading-relaxed text-muted">Review your recorded learning activity. Your personal progress is private by default.</p></div>
        <div role="group" aria-label="Learning history date range" className="flex shrink-0 flex-wrap gap-2">{progressRanges.map((range) => <Button key={range.label} tone={months === range.months ? "primary" : "secondary"} className="rounded-full" aria-pressed={months === range.months} onClick={() => setMonths(range.months)}>{range.label}</Button>)}</div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-3 @min-[64rem]:gap-6">
        {stats.map(({ label, value, icon }) => <div key={label} className={`${panel} flex min-w-0 flex-col justify-between gap-3 p-4 @min-[64rem]:p-5`}><dt className="text-muted">{label}</dt><dd className="flex items-center justify-between gap-2"><span className="font-heading text-3xl font-extrabold">{value}</span><span className="grid size-9 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={icon} /></span></dd></div>)}
      </dl>
      <div className="mt-6 grid items-start gap-6 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="history" className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`}>
          <Heading id="history">Learning history</Heading>
          <p className="mt-1 text-muted" role="status">{evidence.length} {evidence.length === 1 ? "record" : "records"} · {progressRanges.find((range) => range.months === months)?.label}</p>
          {evidence.length ? <ol className="mt-5 grid gap-5 border-l-2 border-soft-teal pl-4">
            {evidence.map((item) => <li key={item.id} className="relative"><span aria-hidden="true" className="absolute top-1.5 -left-5.5 size-2.5 rounded-full border-2 border-surface bg-brand" /><div className="flex flex-wrap justify-between gap-x-3 gap-y-1"><Heading level={3} className="wrap-anywhere">{item.title}</Heading><time className="text-muted" dateTime={item.date.toISOString()}>{progressDate.format(item.date)}</time></div><p className="mt-1 text-muted">{item.source}</p><span className="mt-2 inline-flex rounded-full bg-soft-teal px-2.5 py-1 text-xs font-semibold text-ink">{item.kind}</span></li>)}
          </ol> : <div className="mt-5 rounded-action border border-dashed border-line p-4"><Heading level={3}>No evidence in this period</Heading><p className="mt-1 text-muted">Try a wider date range. Unchecked sources aren’t included in history.</p>{months > 0 && <Button tone="secondary" className="mt-3" onClick={() => setMonths(0)}>Show all time</Button>}</div>}
        </section>
        <div className="grid min-w-0 gap-4">
          <section aria-labelledby="source-checks" className={`${panel} p-5 @min-[64rem]:p-6`}>
            <Heading id="source-checks">Evidence source checks</Heading>
            <p className="mt-1 text-muted">Recent learning activity may need to be checked before it appears in your history.</p>
            {checks.length ? <ul className="mt-4 divide-y divide-line">{checks.map((item) => <li key={item.id} className="py-3">
              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold text-ink ${item.state === "unresolved" ? "bg-amber/35" : "bg-canvas"}`}>{item.state === "unresolved" ? "Unresolved" : "Awaiting check"}</span>
              <p className="mt-2 font-semibold">{item.title}</p><p className="mt-1 text-muted">{item.state === "unresolved" ? "No approved evidence match was found for this activity version. It isn’t included in your totals." : "This source isn’t included in your totals yet."}</p>
            </li>)}</ul> : <p className="mt-4 text-muted">There are no source checks to review.</p>}
            <Button className="mt-4 w-full" onClick={checkSources}>Check sample sources</Button>
            <p className="mt-2 text-muted">Canvas preview only. No live records are checked.</p>
            <p role="status" className={status ? "mt-3 rounded-control bg-soft-teal p-3 text-ink" : "sr-only"}>{status}</p>
          </section>
          <Notice>These records describe learning activity. They do not establish a language level or a qualification.</Notice>
        </div>
      </div>
    </main>
  </LearnerShell>;
}

const signInDestinations: { id: string; name: string; description: string; icon: IconName }[] = [
  { id: "personal", name: "Personal learning", description: "Return to your personal learning space.", icon: "book" },
  { id: "affiliated", name: "Institution learning", description: "Continue learning through an institution you already belong to.", icon: "people" },
  { id: "workspace", name: "Institution workspace", description: "Open the workspace if your membership and role allow it.", icon: "building" },
];
const signInHandoff = (destination: string): Overlay => ({
  title: "Secure sign-in handoff",
  copy: `Selected destination: ${destination}. In the live product, Clerk verifies your identity before VocaClin checks what you can access.`,
  notice: "No account was authenticated and no permissions were granted in this preview.",
});

function AccountLayout({ children, introduction, go, institution = false }: { children: ReactNode; introduction: ReactNode; go: (view: View) => void; institution?: boolean }) {
  return <main id="screen-main" tabIndex={-1} className="min-h-screen @min-[64rem]:grid @min-[64rem]:grid-cols-2">
    <aside className="hidden flex-col justify-between gap-8 bg-ink p-12 text-white @min-[64rem]:flex">
      {brand}
      <div className="max-w-lg">{introduction}</div>
      <p className="text-soft-teal">© VocaClin · Ricoz Innovation</p>
    </aside>
    <div className={`min-w-0 ${institution ? "@min-[64rem]:flex @min-[64rem]:items-center" : ""}`}>
      <header className="border-b border-line bg-surface @min-[64rem]:hidden"><div className="mx-auto flex min-h-16 max-w-content flex-wrap items-center justify-between gap-x-2 px-4">{brand}{institution ? <span className="inline-flex items-center gap-2 font-semibold"><Icon name="building" className="size-4 text-brand" />Institution</span> : <Link className="font-semibold text-muted" href="#discovery" onClick={(event) => { event.preventDefault(); go("discovery"); }}>← Explore learning</Link>}</div></header>
      <div className="mx-auto flex w-full max-w-md flex-col px-4 py-8 @min-[64rem]:max-w-lg @min-[64rem]:px-8 @min-[64rem]:py-12">{children}</div>
    </div>
  </main>;
}

function LearnerSignIn({ show, register, go }: { show: (overlay: Overlay) => void; register: () => void; go: (view: View) => void }) {
  const [destination, setDestination] = useState(signInDestinations[0].id);
  const selected = signInDestinations.find(({ id }) => id === destination) ?? signInDestinations[0];
  function handoff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    show(signInHandoff(selected.name));
  }
  return <AccountLayout go={go} introduction={<>
        <Heading className="text-3xl leading-tight @min-[76rem]:text-4xl">Learn. Practise. Assess. Improve.</Heading>
        <p className="mt-4 text-base leading-relaxed text-soft-teal">Develop practical language and communication skills for healthcare settings.</p>
        <div className="mt-8 max-w-md rounded-panel border border-white/15 bg-white/10 p-5">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-amber"><Icon name="lock" /> ONE VOCACLIN ACCOUNT</span>
          <Heading level={3} className="mt-2">Your identity stays the same.</Heading>
          <p className="mt-2 leading-relaxed text-soft-teal">Your memberships and permissions determine which institution spaces you can access.</p>
        </div>
  </>}>
        <Heading level={1}>Welcome back</Heading>
        <p className="mt-2 text-base leading-relaxed text-muted">Use your existing VocaClin account for both personal and institution access.</p>
        <form className="mt-6 grid gap-5" onSubmit={handoff}>
          <fieldset className="min-w-0">
            <legend className="mb-3 font-semibold">Where would you like to go after signing in?</legend>
            <div className="grid gap-3">{signInDestinations.map(({ id, name, description, icon }) => <label key={id} className={`flex cursor-pointer items-start gap-3 rounded-panel border p-4 ${destination === id ? "border-brand bg-soft-teal" : "border-line bg-surface hover:border-brand"}`}>
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Icon name={icon} /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{name}</span><span id={`destination-${id}`} className="mt-1 block leading-relaxed text-muted">{description}</span></span>
              <Input type="radio" name="sign-in-destination" value={id} checked={destination === id} aria-label={name} aria-describedby={`destination-${id}`} onChange={() => setDestination(id)} className="mt-2" />
            </label>)}</div>
          </fieldset>
          <Notice icon="lock">Signing in does not grant new learning access, institution membership, or workspace permissions.</Notice>
          <div className="grid gap-2"><Button type="submit">Continue to secure sign-in</Button><p className="text-center leading-relaxed text-muted">Sign-in is handled by Clerk in the live product. This preview does not collect credentials.</p></div>
        </form>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2"><span>New to VocaClin?</span><Button tone="quiet" className="px-2" onClick={register}>Create an account</Button></div>
        <div className="mt-5 flex flex-wrap gap-x-4 border-t border-line pt-4"><Link className="font-semibold text-brand" href="#recovery" onClick={(event) => { event.preventDefault(); go("recovery"); }}>Recover account</Link><Link className="font-semibold text-brand" href="#staff-signin" onClick={(event) => { event.preventDefault(); go("staff-signin"); }}>Staff sign-in</Link><p className="w-full text-muted">Staff use a separate sign-in entry point. MFA is required.</p></div>
  </AccountLayout>;
}

function InstitutionSignIn({ show, go }: { show: (overlay: Overlay) => void; go: (view: View) => void }) {
  return <AccountLayout go={go} institution introduction={<>
    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber"><Icon name="building" /> Institution workspace</span>
    <Heading className="mt-5 text-3xl leading-tight @min-[76rem]:text-4xl">Manage your organisation’s learning.</Heading>
    <p className="mt-4 max-w-prose text-base leading-relaxed text-soft-teal">Use the same VocaClin account you use for personal learning. Your organisation membership and role determine what you can access.</p>
    <ul className="mt-6 grid gap-3 text-soft-teal">
      <li className="flex items-start gap-3"><Icon name="people" className="mt-0.5 size-4 shrink-0 text-amber" />Access the organisation where you’re a member.</li>
      <li className="flex items-start gap-3"><Icon name="lock" className="mt-0.5 size-4 shrink-0 text-amber" />See only what your assigned role permits.</li>
    </ul>
  </>}>
    <div className="mb-4"><Link className="font-semibold text-brand" href="#signin" onClick={(event) => { event.preventDefault(); go("signin"); }}><span aria-hidden="true">←</span> Back to sign-in options</Link></div>
    <Heading level={1}>Institution sign-in</Heading>
    <p className="mt-2 text-base leading-relaxed text-muted">Sign in with your existing VocaClin account to open an institution workspace. You don’t need a separate institution account.</p>
    <div className={`${panel} mt-6 grid gap-3 p-5`}>
      <div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Icon name="building" /></span><Heading level={2}>Institution workspace</Heading></div>
      <p className="leading-relaxed text-muted">Clerk handles sign-in. VocaClin then checks your organisation membership and role before opening the workspace.</p>
      <Button onClick={() => show(signInHandoff("Institution workspace"))}>Continue to secure sign-in</Button>
      <p className="text-muted">This preview does not collect credentials.</p>
    </div>
    <div className="mt-5"><Notice icon="lock">If you received an invitation and haven’t joined yet, open your invitation link. Sign-in alone does not accept the invitation or grant access.</Notice></div>
    <div className="mt-5 border-t border-line pt-4">
      <Heading level={3}>New to VocaClin as an institution?</Heading>
      <p className="mt-1 text-muted">Organisation setup is separate from signing in. You can also contact us to discuss your institution’s needs.</p>
      <Link className="mt-1 font-semibold text-brand" href="#enquiry" onClick={(event) => { event.preventDefault(); go("enquiry"); }}>Institutional enquiry <span aria-hidden="true">→</span></Link>
    </div>
  </AccountLayout>;
}

function LearnerSignUp({ go }: { go: (view: View) => void }) {
  const signUpBenefits = ["Use one account for personal and institution learning.", "Accept institution invitations with the same account.", "Your personal learning progress is private by default."];
  return <AccountLayout go={go} introduction={<>
    <Heading className="text-3xl leading-tight @min-[76rem]:text-4xl">Start building healthcare communication skills.</Heading>
    <ul className="mt-6 grid gap-4 text-base text-soft-teal">
      {signUpBenefits.map((item) => <li key={item} className="flex items-start gap-3"><Icon name="check" className="mt-1 size-4 shrink-0 text-amber" />{item}</li>)}
    </ul>
  </>}>
    <Heading level={1}>Create a VocaClin account</Heading>
    <p className="mt-2 text-base leading-relaxed text-muted">Use one account for your own learning and any institution you join. If you’ve received an invitation and already have an account, sign in with that account instead of creating another.</p>
    <div className="mt-6">
      <Notice icon="lock">Creating an account does not enrol you in a course or grant access to institution learning. Access depends on your enrolment, entitlement, or authorised membership.</Notice>
    </div>
    <div className={`${panel} mt-5 grid gap-3 p-5`}>
      <Heading level={2}>Secure account creation</Heading>
      <p className="text-muted">Clerk handles account creation and any required verification. No medical information is needed to create your account.</p>
      <Button onClick={() => go("verification")}>Preview secure sign-up</Button>
      <p className="text-muted">Preview only. No credentials are collected.</p>
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2">
      <span>Already have an account?</span><Button tone="quiet" className="px-2" onClick={() => go("signin")}>Sign in</Button>
    </div>
  </AccountLayout>;
}

const invitationScenarios = [
  ["entry", "Signed out"], ["ready", "Matching verified email"], ["mismatch", "Different email"],
  ["unverified", "Invited email not verified"], ["expired", "Expired link"], ["revoked", "Withdrawn link"],
  ["used", "Already used link"], ["invalid", "Invalid link"], ["retry", "Acceptance error"],
] as const;
type InvitationScenario = typeof invitationScenarios[number][0];
const inactiveInvitations = {
  expired: ["This invitation has expired", "Ask the person who invited you for a new link."],
  revoked: ["This invitation was withdrawn", "Contact your institution if you still expect to join."],
  used: ["This invitation has already been used", "If you’ve already joined, sign in with the account you used to accept the invitation. If you still need access, contact your institution."],
  invalid: ["This invitation link isn’t available", "Check that you opened the complete, most recent link. If it still doesn’t work, contact the person who invited you."],
} as const;
const invitedInstitution = "St Mary’s University Hospital";
const maskedInviteEmail = "a•••@example.com";

function InvitationAcceptance({ scenario, go }: { scenario: InvitationScenario; go: (view: View) => void }) {
  const [stage, setStage] = useState<InvitationScenario | "handoff" | "accepted">(scenario);
  const [handoff, setHandoff] = useState<"sign in" | "create an account" | "verify your email">("sign in");
  const [returnStage, setReturnStage] = useState<InvitationScenario>("entry");
  const [retry, setRetry] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const expires = useRef(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const expiryLabel = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZoneName: undefined }).format(expires.current);
  const inactive = stage === "expired" || stage === "revoked" || stage === "used" || stage === "invalid" ? inactiveInvitations[stage] : null;
  const ready = stage === "ready" || stage === "retry";
  const title = inactive?.[0] ?? (ready ? "Review and accept" : stage === "accepted" ? "Invitation accepted" : stage === "mismatch" ? "Use the invited email" : stage === "unverified" ? "Verify your email to continue" : stage === "handoff" ? "VocaClin account handoff" : "Sign in to accept");
  useEffect(() => { if (focusNext.current) { heading.current?.focus(); focusNext.current = false; } }, [stage]);
  function move(next: typeof stage) { focusNext.current = true; setStage(next); }
  function begin(action: typeof handoff, from: InvitationScenario) {
    setHandoff(action); setReturnStage(from); move("handoff");
  }

  return <div className="flex min-h-screen flex-col">
    <header className="border-b border-line bg-surface"><div className={`${wrap} flex min-h-16 items-center`}>{brand}</div></header>
    <main id="screen-main" tabIndex={-1} className="grid flex-1 place-items-start px-4 py-6 @min-[64rem]:place-items-center @min-[64rem]:py-12">
      <div className="mx-auto grid w-full min-w-0 max-w-lg gap-4">
        <div className="flex items-center gap-4 rounded-panel bg-ink p-4 text-white @min-[64rem]:p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-action bg-white/10 text-amber"><Icon name="building" className="size-6" /></span>
          <div className="min-w-0">
            <p className="text-soft-teal">Institution invitation</p>
            <p className="mt-0.5 font-heading text-xl font-bold leading-snug">{inactive ? "Join an institution" : invitedInstitution}</p>
            {!inactive && stage !== "accepted" && <p className="mt-1 text-soft-teal">Expires <time dateTime={expires.current.toISOString()}>{expiryLabel}</time> (local time)</p>}
          </div>
        </div>
        <section aria-labelledby="invitation-title" className={`${panel} grid gap-4 p-5 @min-[64rem]:p-8`}>
          <Heading id="invitation-title" level={1} tabIndex={-1} className="text-2xl @min-[64rem]:text-3xl"><span ref={heading} tabIndex={-1}>{title}</span></Heading>
          {inactive ? <>
            <p className="leading-relaxed text-muted">{inactive[1]}</p>
            <Button onClick={() => go(stage === "used" ? "institution-signin" : "signin")}>{stage === "used" ? "Go to institution sign-in" : "Go to VocaClin sign-in"}</Button>
          </> : stage === "entry" ? <>
            <p className="leading-relaxed text-muted">Use your existing VocaClin account with the verified email this invitation was sent to: <strong className="wrap-anywhere text-ink">{maskedInviteEmail}</strong>. Signing in returns you here to review and accept.</p>
            <Button onClick={() => begin("sign in", "entry")}>Sign in with VocaClin</Button>
            <div className="flex flex-wrap items-center justify-center gap-x-2"><span className="text-muted">Don’t have an account?</span><Button tone="quiet" className="px-2" onClick={() => begin("create an account", "entry")}>Create a VocaClin account</Button></div>
          </> : stage === "handoff" ? <>
            <p className="leading-relaxed text-muted">In the live product, Clerk lets you {handoff} before returning you to this invitation. Use the email that was invited.</p>
            <Notice icon="lock">No account is authenticated or created here. No email is sent or verified.</Notice>
            <Button onClick={() => move("ready")}>Preview return with matching email</Button>
            <Button tone="quiet" onClick={() => move(returnStage)}>Back to invitation</Button>
          </> : stage === "mismatch" || stage === "unverified" ? <>
            <p className="leading-relaxed text-muted">{stage === "mismatch" ? "The account you’re using doesn’t match the invited email." : "The invited email isn’t verified on this account yet."} To accept, sign in with the verified email this invitation was sent to: <strong className="wrap-anywhere text-ink">{maskedInviteEmail}</strong>.</p>
            <Button onClick={() => begin(stage === "mismatch" ? "sign in" : "verify your email", stage)}>{stage === "mismatch" ? "Switch VocaClin account" : "Continue to email verification"}</Button>
            <p className="text-muted">If the invitation was sent to the wrong address, contact the person who invited you.</p>
          </> : ready ? <>
            <div className="flex items-center gap-2 rounded-action bg-soft-teal p-3 font-semibold"><Icon name="check" className="shrink-0" /> Invited email verified · {maskedInviteEmail}</div>
            <p className="leading-relaxed text-muted">Accept to join <strong className="text-ink">{invitedInstitution}</strong> with this VocaClin account. Your personal learning stays separate. Institution access depends on your assigned role and available learning access.</p>
            {retry && <div role="alert"><Notice>We couldn’t accept the invitation. Try again. If the problem continues, contact your institution.</Notice></div>}
            <Button onClick={() => { if (stage === "retry" && !retry) setRetry(true); else move("accepted"); }}>{retry ? "Retry acceptance" : "Accept invitation"}</Button>
            <Button tone="quiet" onClick={() => begin("sign in", "entry")}>Use a different account</Button>
          </> : <>
            <div role="status" className="rounded-action bg-soft-teal p-3">Acceptance previewed. No membership or access was granted.</div>
            <p className="leading-relaxed text-muted">In the live product, your institution would be linked to this VocaClin account. You don’t need a separate account.</p>
            <Button onClick={() => go("signin")}>Continue to VocaClin sign-in</Button>
          </>}
        </section>
        <p className="text-center leading-relaxed text-muted">One VocaClin account for personal and institution access. Sign-in is handled by Clerk.</p>
      </div>
    </main>
  </div>;
}

function PreviewBoundary({ title, badge, icon, children }: { title: string; badge: string; icon: IconName; children: ReactNode }) {
  return <section className={`${panel} min-w-0 p-5 @min-[64rem]:p-6`}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <span className="grid size-12 place-items-center rounded-action bg-soft-teal text-brand"><Icon name={icon} className="size-5" /></span>
      <span className="rounded-full bg-amber px-3 py-1 text-xs font-semibold text-ink">{badge}</span>
    </div>
    <Heading>{title}</Heading>
    <div className="mt-2 leading-relaxed text-muted">{children}</div>
  </section>;
}

function LearnerCredentials({ go }: { go: (view: View) => void }) {
  return <LearnerShell title="Credentials" privacy="This preview does not display personal credential records." go={go}>
    <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-5 py-6 @min-[64rem]:py-8`}>
      <div><Heading level={1}>Credentials</Heading><p className="mt-2 text-muted">Availability of VocaClin course-completion credentials.</p></div>
      <div className="grid items-start gap-4 @min-[64rem]:grid-cols-2">
        <PreviewBoundary title="Course-completion credentials" badge="Not available" icon="award">
          <p>VocaClin isn’t issuing credentials in this preview. A course-completion credential records completion only; it does not certify language proficiency or confer an external qualification.</p>
          <div className="mt-2"><DesignLink to="learner-credential-detail" go={go}>Preview credential status and history →</DesignLink></div>
          <Link className="mt-3 font-semibold text-brand" href="#progress" onClick={(event) => { event.preventDefault(); go("progress"); }}>View recorded learning activity <span aria-hidden="true">→</span></Link>
        </PreviewBoundary>
        <section className={`${panel} grid gap-3 p-5 @min-[64rem]:p-6`}>
          <Heading>Credentials from other issuers</Heading>
          <p className="leading-relaxed text-muted">Institution-issued and external credentials remain under the authority of their original issuers. This preview does not accept or verify claims about those credentials.</p>
          <DesignLink to="learner-credential-claims" go={go}>Preview an unverified claim draft →</DesignLink>
        </section>
      </div>
      <Notice icon="lock">No credential records, downloads or sharing links are available in this preview.</Notice>
    </main>
  </LearnerShell>;
}

type EditorialArea = "curriculum" | "content";
const operationsDestinations = [
  { id: "credential-management", name: "Credential Management", icon: "award", href: "#credential-management" },
  { id: "curriculum", name: "Curriculum", icon: "book", href: "#curriculum" },
  { id: "content", name: "Content", icon: "list", href: "#content" },
] as const;
type OperationsDestination = typeof operationsDestinations[number]["id"] | AdditionalOperationsDestination;
type WorkspaceDestination = OperationsDestination | InstitutionDestination;
const institutionLinks = (Object.keys(institutionWorkspaces) as InstitutionDestination[]).map((id) => ({ id, name: institutionWorkspaces[id].name, icon: "building" as const, href: `#${id}` }));
const extendedOperationsLinks = (Object.keys(operationsWorkspaces) as AdditionalOperationsDestination[]).map((id) => ({ id, name: operationsWorkspaces[id].name, icon: "list" as const, href: `#${id}` }));
const editorialAreas = {
  curriculum: { description: "Organise learning into versioned curriculum structures.", title: "Curriculum structures", detail: "Curriculum versions organise learning and reference specific published content versions. Content itself is managed separately.", unavailable: "No curriculum records are shown. Editing structures and publishing curriculum versions are not available here." },
  content: { description: "Keep content versions and their review, rights and publication records together.", title: "Content governance", detail: "Rights evidence, reviews and publication decisions apply to the exact content version. This workspace does not edit curriculum structures.", unavailable: "No content records are shown. Review decisions and publication actions are not available here." },
} satisfies Record<EditorialArea, { description: string; title: string; detail: string; unavailable: string }>;

function WorkspacePreview({ active, select, context, switchExperience, personalHome, detail, previewLinks }: { active: WorkspaceDestination; select: (destination: WorkspaceDestination) => void; context?: string; switchExperience: () => void; personalHome: () => void; detail?: { name: string; subtitle?: string; content: ReactNode }; previewLinks?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (open) current.current?.focus(); }, [open]);
  const institution = Object.hasOwn(institutionWorkspaces, active);
  const experience = institution ? "Institution" : "Platform Operations";
  const destinations = institution ? institutionLinks : [extendedOperationsLinks[0], ...operationsDestinations, ...extendedOperationsLinks.slice(1)];
  const destination = destinations.find(({ id }) => id === active)!;
  const workspace = institution ? institutionWorkspaces[active as InstitutionDestination] : operationsWorkspaces[active as AdditionalOperationsDestination];
  const editorial = active === "curriculum" || active === "content" ? editorialAreas[active] : null;
  function navigation(mobile: boolean) {
    return <nav aria-label={`${experience} previews`} className="grid gap-1">
      {destinations.map(({ id, name, icon, href }) => <Link key={id} href={href} ref={mobile && id === active ? current : undefined} aria-current={id === active ? "page" : undefined} className={`rounded-control px-3 font-semibold ${id === active ? "bg-soft-teal text-ink" : "text-white hover:bg-white/10"}`} onClick={(event) => { event.preventDefault(); setOpen(false); select(id); }}><Icon name={icon} className="size-4 shrink-0" />{name}</Link>)}
      {institution && <div className="mt-2 grid gap-1 border-t border-white/25 pt-2">
        <Link href="#experiences" className="rounded-control px-3 font-semibold text-white hover:bg-white/10" onClick={(event) => { event.preventDefault(); setOpen(false); switchExperience(); }}><Icon name="building" />Switch experience</Link>
        <Link href="#dashboard" className="rounded-control px-3 font-semibold text-white hover:bg-white/10" onClick={(event) => { event.preventDefault(); setOpen(false); personalHome(); }}><Icon name="home" />Personal home</Link>
      </div>}
    </nav>;
  }
  const identity = <div className="grid gap-1">{brand}<p className={`font-semibold ${institution ? "text-soft-teal" : "text-amber"}`}>{experience}</p></div>;
  const shellColor = institution ? "bg-ink" : "bg-admin";
  return <div className="min-h-screen @min-[64rem]:grid @min-[64rem]:grid-cols-[15rem_minmax(0,1fr)]">
    <aside className={`${shellColor} hidden flex-col gap-8 p-4 text-white @min-[64rem]:flex`}>{identity}{navigation(false)}</aside>
    <div className="min-w-0">
      <header className={`${shellColor} border-b border-line text-white @min-[64rem]:bg-surface @min-[64rem]:text-ink`} onKeyDown={(event) => { if (open && event.key === "Escape") { setOpen(false); menu.current?.focus(); } }}>
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 @min-[64rem]:px-6">
          <div className="@min-[64rem]:hidden">{identity}</div>
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-muted @min-[64rem]:flex"><span>{experience}</span><span aria-hidden="true">›</span><span aria-current={detail ? undefined : "page"} className="font-semibold text-ink">{destination.name}</span>{detail && <><span aria-hidden="true">›</span><span aria-current="page" className="font-semibold text-ink">{detail.name}</span></>}</nav>
          <span className="hidden rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold @min-[64rem]:inline">Design preview</span>
          <IconButton ref={menu} className="shrink-0 border-soft-teal hover:bg-soft-teal hover:text-ink @min-[64rem]:hidden" aria-label={`${open ? "Close" : "Open"} ${institution ? "Institution" : "Operations"} menu`} aria-expanded={open} aria-controls="workspace-menu" onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} /></IconButton>
        </div>
        <div id="workspace-menu" hidden={!open} className="max-h-96 overflow-y-auto px-4 pb-4 @min-[64rem]:hidden">{navigation(true)}</div>
      </header>
      <main id="screen-main" tabIndex={-1} aria-labelledby="workspace-title" className="mx-auto grid w-full max-w-content gap-5 px-4 py-6 @min-[64rem]:max-w-page @min-[64rem]:px-6 @min-[64rem]:py-8">
        <div>{detail && <Link href={destination.href} className="mb-2 font-semibold text-brand" onClick={(event) => { event.preventDefault(); select(active); }}><span aria-hidden="true">←</span> Back to {destination.name}</Link>}{context && institution && <p className="mb-2 w-fit rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold">{context} · Preview</p>}<Heading level={1} id="workspace-title">{detail?.name ?? destination.name}</Heading>{detail?.subtitle ? <p className="mt-2 max-w-prose text-base text-muted">{detail.subtitle}</p> : !detail && <p className="mt-2 text-muted">{workspace?.intro ?? editorial?.description ?? "Availability of VocaClin credential administration."}</p>}</div>
        {!detail && previewLinks}
        {detail ? detail.content : workspace ? <WorkspaceSections key={active} workspace={workspace} activities={active === "learning-activities"} /> : <div className="grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <PreviewBoundary title={editorial?.title ?? "Credential records"} badge={editorial ? "Preview only" : "Not available"} icon={destination.icon}>
            <p>{editorial?.unavailable ?? "Phase 12 approvals are pending. This preview does not provide credential lookup, issuance, verification, correction or revocation."}</p>
          </PreviewBoundary>
          <section className={`${panel} p-5`}>
            <Heading>{editorial ? "Workspace boundary" : "Issuer authority"}</Heading>
            <p className="mt-2 leading-relaxed text-muted">{editorial?.detail ?? "VocaClin cannot change or revoke a credential issued by an institution or another external issuer."}</p>
          </section>
        </div>}
        <Notice icon="lock">Design preview only. No live records are loaded, and navigating between previews does not grant {institution ? "institution" : "staff"} access.{detail && " Sample changes reset on reload."}</Notice>
      </main>
    </div>
  </div>;
}

function CorrectionTracker() {
  return <details className="group w-full rounded-control border border-line bg-canvas px-3">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2 font-semibold text-ink"><Icon name="list" className="size-4 shrink-0" /><span className="flex-1">Section 4 findings: {completedCorrections}/{corrections.length} complete · {activeCorrections} in progress · {corrections.length - completedCorrections - activeCorrections} pending</span><span aria-hidden="true" className="group-open:rotate-180">⌄</span></summary>
    <ol className="grid list-decimal gap-x-8 gap-y-2 pb-4 pl-6 lg:grid-cols-2">
      {corrections.map(({ title, status, note }) => <li key={title} className="rounded-control border border-line bg-surface p-3"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold">{title}</span><span className={`rounded-full px-2 py-1 text-xs font-semibold ${status === "Pending" ? "bg-canvas" : "bg-soft-teal"}`}>{status}</span></div><p className="mt-1 text-muted">{note}</p></li>)}
    </ol>
  </details>;
}

function ScreenPicker({ active, currentLabel, select }: { active: View; currentLabel: string; select: (view: View) => void }) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const matches = views.filter(({ id, name }) => query.trim().toLowerCase().split(/\s+/).every((word) => `${name} ${id} ${id.startsWith("ops-") ? "platform operations" : ""}`.toLowerCase().includes(word)));
  return <section className="grid w-full gap-3 rounded-panel border border-line bg-canvas p-4" aria-labelledby="canvas-screens-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><Heading id="canvas-screens-title">Screen previews</Heading><p className="mt-1 text-muted">One screen is shown below at a time. Select another to switch.</p></div>
      <p className="max-w-full break-words rounded-control bg-soft-teal px-3 py-2 font-semibold"><span className="text-muted">Showing:</span> {currentLabel}</p>
    </div>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid w-full max-w-sm min-w-0 gap-1 font-semibold">Find a preview<Input ref={search} type="search" value={query} placeholder="Search by screen name" onChange={(event) => setQuery(event.target.value)} /></label>
      {query && <Button tone="secondary" onClick={() => { setQuery(""); search.current?.focus(); }}>Clear search</Button>}
      <p role="status" className="py-2 text-muted">{matches.length === views.length ? `${views.length} selectable previews` : `${matches.length} of ${views.length} previews`}</p>
    </div>
    {matches.length ? <div role="group" aria-label="Choose a screen to preview" tabIndex={0} className="max-h-36 overflow-y-auto rounded-control border border-line bg-surface p-2 focus-visible:outline-2 focus-visible:outline-brand">
      <div className="flex flex-wrap gap-1.5">{matches.map((item) => <Button key={item.id} tone={active === item.id ? "primary" : "secondary"} className="max-w-full break-words" aria-pressed={active === item.id} onClick={() => select(item.id)}>{item.name}</Button>)}</div>
    </div> : <p className="rounded-control border border-line bg-surface p-3 text-muted">No previews match your search. Clear it to browse all screens.</p>}
    <p className="text-muted">Institution and Operations workspaces also have their own navigation. The design backlog below tracks planned work, not the number of buttons in this picker.</p>
  </section>;
}

function DesignSystem() {
  return <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-6 py-8 @min-[64rem]:py-14`}>
    <section className={`${panel} p-6 @min-[64rem]:p-8`}><span className="rounded-full bg-soft-teal px-3 py-1.5 text-xs font-semibold">{system.version}</span><Heading level={1} className="mt-4">VocaClin Design System</Heading><p className="mt-3 max-w-prose text-base leading-relaxed text-muted">The v1.0 reference remains the visual baseline. This addendum documents reusable patterns for corrected screens. No brand tokens have changed.</p></section>
    <section className={`${panel} p-6 @min-[64rem]:p-8`}><Heading>Colour</Heading><div className="mt-4 grid grid-cols-2 gap-3 @min-[64rem]:grid-cols-4">{system.palette.map(([name, hex, css]) => <div key={name} className="min-w-0 overflow-hidden rounded-control border border-line"><div aria-hidden="true" className={`${css} h-12`} /><div className="p-3"><strong>{name}</strong><div className="mt-1 font-mono text-xs">{hex}</div></div></div>)}</div><p className="mt-4 text-muted">Coral and success swatches are indicators; don’t rely on the swatch itself to convey a status.</p></section>
    <section className={`${panel} p-6 @min-[64rem]:p-8`}><Heading>Type and layout</Heading><p className="mt-3 text-muted">Plus Jakarta Sans headings, Inter body and controls, 4px spacing grid, flat bordered panels, 44px touch targets, and a 2px teal focus outline.</p></section>
    <section className={`${panel} p-6 @min-[64rem]:p-8`}><Heading>New compositions</Heading><div className="mt-4 grid gap-4 @min-[64rem]:grid-cols-2">{system.additions.map(([title, copy]) => <div key={title} className="rounded-action bg-canvas p-4"><Heading level={3}>{title}</Heading><p className="mt-2 leading-relaxed text-muted">{copy}</p></div>)}</div></section>
  </main>;
}

type Overlay = { title: string; copy: string; notice?: string };
function ReleaseDesignTracker() {
  return <details className="w-full rounded-control border border-line bg-canvas px-3">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2 font-semibold text-ink"><Icon name="list" />Release 1 design backlog: {releaseDesignDone}/{releaseDesignTotal} done · {releaseDesignTotal - releaseDesignDone} remaining</summary>
    <p className="pb-3 text-muted">Counts new or missing canvas destinations from the audit, not states, viewport variants or production readiness. Remaining includes approval-gated designs.</p>
    <div className="grid gap-3 pb-4 lg:grid-cols-2">
      {releaseDesignInventory.map(({ area, screens, done }) => <section key={area} className={`${panel} p-4`}>
        <Heading level={3}>{area} · {screens.length} {done ? "done" : "remaining"}</Heading>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{screens.map((name) => <li key={name}>{name}</li>)}</ul>
      </section>)}
    </div>
  </details>;
}

export default function App() {
  const [view, setView] = useState<View>("verification");
  const [identityOutcome, setIdentityOutcome] = useState<IdentityOutcome>("success");
  const [sessionStage, setSessionStage] = useState<SessionStage>("learner-warning");
  const [lastExperience, setLastExperience] = useState<SampleExperience>("personal");
  const [activeInstitution, setActiveInstitution] = useState<SampleInstitution | null>(null);
  const [availability, setAvailability] = useState<InstitutionAvailability>("available");
  const [withdrawn, setWithdrawn] = useState<SampleInstitution>(sampleInstitutions[0].id);
  const [sampleAttempt, setSampleAttempt] = useState<SampleAttempt | null>(null);
  const [placementMemory, setPlacementMemory] = useState<PlacementMemory>({ goalId: "", byGoal: {} });
  const [selectedResult, setSelectedResult] = useState("");
  const [evaluationScenario, setEvaluationScenario] = useState<EvaluationScenario>("sample");
  const [evaluationRecord, setEvaluationRecord] = useState("");
  const [curriculumModule, setCurriculumModule] = useState(defaultCurriculumLabel);
  const [authoring, setAuthoring] = useState(initialAuthoring);
  const [editorialArea, setEditorialArea] = useState<EditorialArea>("curriculum");
  const [institutionArea, setInstitutionArea] = useState<InstitutionDestination>("learning-activities");
  const [institutionExample] = useState(initialInstitutionDetails);
  const [institutionSamples, setInstitutionSamples] = useState<Record<string, InstitutionDetailsData>>({});
  const [institutionExamDrafts, setInstitutionExamDrafts] = useState<Partial<Record<string, InstitutionExamDraft>>>({});
  const [institutionProfiles, setInstitutionProfiles] = useState<Partial<Record<string, OrganizationProfile>>>({});
  const [operationsArea, setOperationsArea] = useState<AdditionalOperationsDestination>("operations-overview");
  const [credentialClaimDraft, setCredentialClaimDraft] = useState<ClaimDraft | null>(null);
  const [notificationRead, setNotificationRead] = useState<NotificationReadState>({});
  const [courseState, setCourseState] = useState<CourseState>("eligible");
  const [lessonDraft, setLessonDraft] = useState<AnswerDraft | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<PracticeAnswers>({});
  const [discoveryType, setDiscoveryType] = useState("All types");
  const [invitationScenario, setInvitationScenario] = useState<InvitationScenario>("entry");
  const [organizationScenario, setOrganizationScenario] = useState<OrganizationScenario>("draft");
  const [goals, setGoals] = useState(initialGoals);
  const [progressRecords, setProgressRecords] = useState(sampleProgress);
  const [size, setSize] = useState<"desktop" | "mobile">("desktop");
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const moved = useRef(false);
  useEffect(() => { if (overlay && !dialog.current?.open) dialog.current?.showModal(); }, [overlay]);
  useEffect(() => {
    if (moved.current) { document.getElementById("screen-main")?.focus(); moved.current = false; }
  }, [view, editorialArea, institutionArea, operationsArea]);
  function go(next: View, initialType = "All types") {
    if (view === next) { document.getElementById("screen-main")?.focus(); return; }
    if (next === "discovery") setDiscoveryType(initialType);
    moved.current = true;
    setView(next);
  }
  function show(item: Overlay) { previous.current = document.activeElement as HTMLElement; setOverlay(item); }
  const account = () => go("signin");
  const register = () => go("signup");
  const privacy = () => show({ title: "Privacy notice", copy: "The full privacy notice isn’t included in this prototype. Nothing you enter here is sent or stored." });
  const publicView = view === "enquiry" || view === "discovery" || view === "public-discovery-search";
  const credentialDesign = credentialDesignViews.find(({ id }) => id === view);
  const operationsService = operationsServiceViews.find(({ id }) => id === view);
  const showSearchDescription = (item: CatalogItem) => show({ title: item.title, copy: item.copy, notice: "Sample catalogue information only. Viewing a description does not grant enrolment or access." });
  const navigationPreview = learnerNavigationViews.find(({ id }) => id === view);
  const examPreview = examViews.find(({ id }) => id === view);
  const privateExamPreview = privateExamViews.find(({ id }) => id === view);
  const learnerOutcome = learnerOutcomeViews.find(({ id }) => id === view);
  const learnerAccess = learnerAccessViews.find(({ id }) => id === view);
  const evaluator = evaluatorViews.find(({ id }) => id === view);
  const operationsRecord = operationsRecordViews.find(({ id }) => id === view);
  const operationsWorkflow = operationsWorkflowViews.find(({ id }) => id === view);
  const identityPreview = identityViews.find(({ id }) => id === view);
  const institutionDetail = institutionDetailViews.find(({ id }) => id === view);
  const institutionAssessment = institutionAssessmentViews.find(({ id }) => id === view);
  const institutionSettings = view === organizationSettingsView.id ? organizationSettingsView : undefined;
  const institutionSubview = institutionDetail ?? institutionAssessment ?? evaluator ?? institutionSettings;
  const currentPreviewLabel = view === "operations" || view === "institution-workspace" || view === "editorial"
    ? view === "operations" ? operationsWorkspaces[operationsArea].name : view === "institution-workspace" ? institutionWorkspaces[institutionArea].name : editorialArea === "curriculum" ? "Curriculum" : "Content"
    : views.find(({ id }) => id === view)?.name ?? view;
  const sampleKey = activeInstitution ?? "standalone";
  const institutionData = institutionSamples[sampleKey] ?? institutionExample;
  const institutionExamDraft = institutionExamDrafts[sampleKey];
  const institutionContext = sampleInstitutions.find(({ id }) => id === activeInstitution)?.name;
  const institutionProfile = institutionProfiles[sampleKey] ?? { name: institutionContext ?? "Sample institution", email: "office@example.test" };
  const resultEntries: ResultEntry[] = assessmentEntries.flatMap(({ title, source, context, status }) =>
    status === "Submitted" || status === "Frozen" ? [{ title, source, context, status }] : []);
  if (sampleAttempt?.status === "submitted") resultEntries.unshift({ title: examTitle, source: "VocaClin", context: "Platform", status: "Submitted", activeSample: true });
  function enterExperience(destination: SampleExperience) {
    if (destination === "personal") {
      setLastExperience("personal");
      setActiveInstitution(null);
      go("dashboard");
      return;
    }
    if (!availableInstitutions(availability, withdrawn).some(({ id }) => id === destination)) return;
    setLastExperience(destination);
    setActiveInstitution(destination);
    setInstitutionArea("institution-overview");
    go("institution-workspace");
  }
  function changeAvailability(next: InstitutionAvailability) {
    const revoked = lastExperience === "personal" ? sampleInstitutions[0].id : lastExperience;
    if (next === "withdrawn") setWithdrawn(revoked);
    setAvailability(next);
    if (activeInstitution && !availableInstitutions(next, revoked).some(({ id }) => id === activeInstitution)) {
      setActiveInstitution(null);
      if (view === "institution-workspace" || institutionSubview) go("experiences");
    }
  }
  function changeCourse(state: CourseState) {
    if (courseState === "withdrawn" && state === "active") setLessonDraft(null);
    setCourseState(state);
  }
  function selectWorkspace(destination: WorkspaceDestination) {
    if (destination === "credential-management") { go(destination); return; }
    if (destination === "curriculum" || destination === "content") {
      if (view === "editorial" && editorialArea === destination) { go("editorial"); return; }
      moved.current = true;
      setEditorialArea(destination);
      setView("editorial");
      return;
    }
    if (Object.hasOwn(institutionWorkspaces, destination)) {
      if (view === "institution-workspace" && institutionArea === destination) { go(view); return; }
      moved.current = true;
      setInstitutionArea(destination as InstitutionDestination);
      setView("institution-workspace");
      return;
    }
    if (view === "operations" && operationsArea === destination) { go(view); return; }
    moved.current = true;
    setOperationsArea(destination as AdditionalOperationsDestination);
    setView("operations");
  }
  return <>
    <aside aria-label="Canvas preview controls" className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3">
        <ScreenPicker active={view} currentLabel={currentPreviewLabel} select={go} />
        <CorrectionTracker />
        <ReleaseDesignTracker />
        <div role="group" aria-label="Viewport" className="flex gap-1.5"><Button tone={size === "desktop" ? "primary" : "secondary"} aria-pressed={size === "desktop"} onClick={() => setSize("desktop")}><Icon name="desktop" />Desktop</Button><Button tone={size === "mobile" ? "primary" : "secondary"} aria-pressed={size === "mobile"} onClick={() => setSize("mobile")}><Icon name="phone" />Mobile</Button></div>
        {identityPreview && <IdentityControls view={identityPreview.id} outcome={identityOutcome} setOutcome={setIdentityOutcome} session={sessionStage} setSession={setSessionStage} />}
        {(view === "experiences" || ((view === "institution-workspace" || institutionSubview) && activeInstitution)) && <label className="flex w-full flex-wrap items-center gap-2 rounded-control border border-line bg-canvas p-3 font-semibold">Institution access scenario<Select className="max-w-xs" value={availability} onChange={(event) => changeAvailability(event.target.value as InstitutionAvailability)}><option value="available">Sample memberships available</option><option value="none">No memberships</option><option value="withdrawn">Last institution access withdrawn</option></Select></label>}
        {view === "learning" && <p className="w-full text-muted">Learning navigation preview. Course access is shown with fictional scenarios.</p>}
        {(view === "course" || view === "lesson") && <div className="flex w-full flex-wrap items-center gap-2 rounded-control border border-line bg-canvas p-3"><label htmlFor="course-scenario" className="font-semibold">Preview scenario</label><Select id="course-scenario" className="max-w-xs" value={courseState} onChange={(event) => { setCourseState(event.target.value as CourseState); setLessonDraft(null); }}>{(Object.keys(courseScenarios) as CourseState[]).map((key) => <option key={key} value={key}>{courseScenarios[key].title}</option>)}</Select><p className="text-muted">Fictional enrolment. Changing the scenario resets the lesson draft.</p></div>}
        {view === "institution-registration" && <OrganizationPreviewControls scenario={organizationScenario} change={setOrganizationScenario} />}
        {view === "invitation" && <div className="flex w-full flex-wrap items-center gap-2 rounded-control border border-line bg-canvas p-3"><label htmlFor="invitation-scenario" className="font-semibold">Preview scenario</label><Select id="invitation-scenario" className="max-w-xs" value={invitationScenario} onChange={(event) => setInvitationScenario(event.target.value as InvitationScenario)}>{invitationScenarios.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select><p className="text-muted">Sample invitation only. Changing the scenario resets the example.</p></div>}
      </div>
    </aside>
    <div className={`@container mx-auto min-h-screen bg-canvas ${size === "mobile" ? "max-w-phone border-x border-line" : "w-full"}`}>
      {view === "home" && <Homepage go={go} register={register} account={account} privacy={privacy} />}
      {publicView && <PublicHeader key={view} view={view} go={go} account={account} register={register} />}
      {view === "enquiry" && <Enquiry go={go} privacy={privacy} preview={() => show({ title: "Enquiry preview complete", copy: "The required fields passed this prototype’s validation. No enquiry was sent or stored.", notice: `For a real enquiry, email ${contact}. Please do not include learner or patient information.` })} />}
      {view === "discovery" && <Discovery initialType={discoveryType} account={account} go={go} details={(item) => show({ title: item.title, copy: item.copy, notice: "You’re viewing a public description. To start this activity, sign in and check that you have access." })} />}
      {view === "public-discovery-search" && <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-5 py-6 @min-[64rem]:py-10`}><DesignLink to="discovery" go={go}>← Back to Learning Discovery</DesignLink><Heading level={1}>Public discovery search results</Heading><CatalogSearch items={searchCatalog} details={showSearchDescription} /></main>}
      {view === "dashboard" && <LearnerDashboard go={go} goals={goals} records={progressRecords} browse={(type) => go("discovery", type)} />}
      {identityPreview && <IdentityJourney key={identityPreview.id === "session" ? sessionStage : identityPreview.id} view={identityPreview.id} outcome={identityOutcome} session={sessionStage} brand={brand} icon={<Icon name={identityPreview.id === "verification" ? "mail" : identityPreview.id === "session" ? "clock" : "lock"} className="size-5" />} go={go} />}
      {view === "experiences" && <LearnerShell title="Switch experience" privacy="This preview does not change your account or memberships." go={go}><main id="screen-main" tabIndex={-1} className={`${wrap} py-6 @min-[64rem]:py-8`}><ExperiencePicker last={lastExperience} availability={availability} withdrawn={withdrawn} enter={enterExperience} /></main></LearnerShell>}
      {navigationPreview && <LearnerNavigationPreview key={navigationPreview.id} view={navigationPreview.id} go={go} browse={(type) => go("discovery", type)} courseState={courseState} changeCourse={changeCourse} lessonDraft={lessonDraft} saveLesson={setLessonDraft} practiceAnswers={practiceAnswers} changePractice={setPracticeAnswers} />}
      {view === "assessment" && <Assessment show={show} go={go} attempt={sampleAttempt} />}
      {examPreview && <LearnerShell title={examPreview.name} section="Assessment" privacy="This sample does not send or score your responses." go={go}>
        <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-4 py-5 @min-[64rem]:gap-5 @min-[64rem]:py-8`}>
          <ExaminationPreview key={examPreview.id} view={examPreview.id} attempt={sampleAttempt} update={setSampleAttempt} go={go} />
        </main>
      </LearnerShell>}
      {privateExamPreview && <LearnerShell title={privateExamPreview.name} section="Assessment" privacy="Personal drafts in this preview are not sent or shared." go={go}>
        <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-4 py-5 @min-[64rem]:gap-5 @min-[64rem]:py-8`}>
          <PrivateExaminations key={privateExamPreview.id} view={privateExamPreview.id} data={authoring} update={setAuthoring} go={go} />
        </main>
      </LearnerShell>}
      {learnerOutcome && <LearnerShell title={learnerOutcome.name} section="Assessment" privacy="Sample placement notes and attempt records are not sent or shared." go={go}>
        <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-4 py-5 @min-[64rem]:gap-5 @min-[64rem]:py-8`}>
          <LearnerOutcomePreviews key={learnerOutcome.id} view={learnerOutcome.id} goals={goals} memory={placementMemory} update={setPlacementMemory} entries={resultEntries} selected={selectedResult} go={go} open={(title) => { setSelectedResult(title); go("learner-result-detail"); }} />
        </main>
      </LearnerShell>}
      {learnerAccess && <LearnerShell title={learnerAccess.name} section={learnerAccess.section} privacy="Design preview only. No live data, authorization checks or media delivery are connected." go={go}>
        <main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-4 py-5 @min-[64rem]:gap-5 @min-[64rem]:py-8`}>
          <LearnerAccessPreview key={learnerAccess.id} view={learnerAccess.id} go={go} goals={goals.map((goal) => ({
            id: goal.id, name: goal.name,
            linkedLearning: goalReferences.learning.find(({ id }) => id === goal.learning)?.title,
            linkedEvidence: goalReferences.evidence.find(({ id }) => id === goal.evidence)?.title,
            evidenceAvailable: goal.evidence === "care-routines" && progressRecords.some(({ id, state }) => id === "routines" && state === "recorded"),
          }))} />
        </main>
      </LearnerShell>}
      {view === "placement" && <Placement go={go} />}
      {view === "feedback" && <Feedback go={go} />}
      {view === "onboarding" && <LearnerOnboarding go={go} />}
      {view === "settings" && <LearnerSettings show={show} go={go} />}
      {view === "goals" && <LearningGoals goals={goals} go={go} save={(goal) => setGoals((items) => items.some((item) => item.id === goal.id) ? items.map((item) => item.id === goal.id ? goal : item) : [goal, ...items])} />}
      {view === "progress" && <Progress records={progressRecords} go={go} sync={() => setProgressRecords((items) => items.map((item) => item.state === "unchecked" ? { ...item, state: "recorded" } : item))} />}
      {view === "credentials" && <LearnerCredentials go={go} />}
      {credentialDesign && <LearnerShell title={credentialDesign.name} privacy="Fictional credential details only. Nothing is issued, sent or verified." go={go}><main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-5 py-6 @min-[64rem]:py-8`}><CredentialDesign view={credentialDesign.id} draft={credentialClaimDraft} save={setCredentialClaimDraft} go={go} /></main></LearnerShell>}
      {view === "notifications" && <LearnerShell title="Notifications" privacy="Notifications in this prototype are fictional and no messages are sent." go={go}><main id="screen-main" tabIndex={-1} className={`${wrap} grid gap-5 py-6 @min-[64rem]:py-8`}><Notifications read={notificationRead} setRead={setNotificationRead} /></main></LearnerShell>}
      {(view === "credential-management" || view === "editorial" || view === "operations" || view === "institution-workspace") && <WorkspacePreview active={view === "editorial" ? editorialArea : view === "operations" ? operationsArea : view === "institution-workspace" ? institutionArea : view} select={selectWorkspace} context={institutionContext} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} previewLinks={view === "institution-workspace" ? <>
        <InstitutionDetailLinks active={institutionArea} data={institutionData} go={go} />
        <InstitutionAssessmentLinks active={institutionArea} draft={institutionExamDraft} go={go} />
        {institutionArea === "institution-examinations" && <Link href="#evaluation-queue" className="w-fit font-semibold text-brand" onClick={(event) => { event.preventDefault(); go("evaluation-queue"); }}>Preview evaluation queue <span aria-hidden="true">→</span></Link>}
        {institutionArea === "institution-settings" && <OrganizationSettingsLink name={institutionProfile.name} open={() => go(organizationSettingsView.id)} />}
      </> : <>
        <OperationsRecordLinks active={view === "operations" ? operationsArea : view === "editorial" ? editorialArea : view} go={go} />
        {view === "operations" && <><OperationsWorkflowLinks active={operationsArea} go={go} /><OperationsServiceLinks active={operationsArea} go={go} />{operationsArea === "operations-overview" && <DesignLink to="staff-discovery-search" go={go}>Preview authorized staff search →</DesignLink>}</>}
      </>} />}
      {operationsRecord && <WorkspacePreview active={operationsRecord.parent} select={selectWorkspace} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} detail={{ name: operationsRecord.name, content: <OperationsRecordPreview key={operationsRecord.id} view={operationsRecord.id} go={go} moduleName={curriculumModule} save={setCurriculumModule} /> }} />}
      {operationsWorkflow && <WorkspacePreview key={operationsWorkflow.id} active={operationsWorkflow.parent} select={selectWorkspace} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} detail={{ name: operationsWorkflow.name, subtitle: operationsWorkflow.subtitle, content: <OperationsWorkflowDesign view={operationsWorkflow.id} go={go} /> }} />}
      {operationsService && <WorkspacePreview key={operationsService.id} active={operationsService.parent} select={selectWorkspace} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} detail={{ name: operationsService.name, subtitle: operationsService.subtitle, content: <OperationsServiceDesign view={operationsService.id} go={go} /> }} />}
      {view === "staff-discovery-search" && <WorkspacePreview key={view} active="operations-overview" select={selectWorkspace} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} detail={{ name: discoveryDesignViews[1].name, subtitle: "Search the published catalogue from a staff workspace. Showing this design does not authorize access.", content: <CatalogSearch staff items={searchCatalog} details={showSearchDescription} /> }} />}
      {institutionSubview && <WorkspacePreview active={institutionSubview.parent} select={selectWorkspace} context={institutionContext ?? "Sample institution"} switchExperience={() => go("experiences")} personalHome={() => enterExperience("personal")} detail={{ name: institutionSubview.name, content: institutionDetail
        ? <InstitutionDetails key={`${sampleKey}:${institutionDetail.id}`} view={institutionDetail.id} data={institutionData} go={go} update={(change) => setInstitutionSamples((samples) => ({ ...samples, [sampleKey]: change(samples[sampleKey] ?? institutionExample) }))} />
        : institutionAssessment
          ? <InstitutionAssessmentReports key={`${sampleKey}:${institutionAssessment.id}`} view={institutionAssessment.id} draft={institutionExamDraft} go={go} save={(draft) => setInstitutionExamDrafts((samples) => ({ ...samples, [sampleKey]: draft }))} />
          : evaluator
            ? <EvaluationPreview key={`${sampleKey}:${evaluator.id}`} view={evaluator.id} scenario={evaluationScenario} changeScenario={setEvaluationScenario} selected={evaluationRecord} open={(id) => { setEvaluationRecord(id); go("rubric-marking"); }} go={go} />
            : <OrganizationSettingsPreview key={sampleKey} profile={institutionProfile} save={(profile) => setInstitutionProfiles((samples) => ({ ...samples, [sampleKey]: profile }))} />,
      }} />}
      {view === "signin" && <LearnerSignIn show={show} register={register} go={go} />}
      {view === "signup" && <LearnerSignUp go={go} />}
      {view === "institution-signin" && <InstitutionSignIn show={show} go={go} />}
      {view === "invitation" && <InvitationAcceptance key={invitationScenario} scenario={invitationScenario} go={go} />}
      <div hidden={view !== "institution-registration"}><OrganizationRegistration active={view === "institution-registration"} key={organizationScenario} scenario={organizationScenario} brand={brand} enquiry={() => go("enquiry")} signIn={() => go("institution-signin")} learnerSignIn={account} /></div>
      {view === "system" && <DesignSystem />}
      {publicView && <footer className="bg-admin py-4 text-white"><div className={`${wrap} flex flex-wrap items-center justify-between gap-x-5 gap-y-1`}><p>© VocaClin · Ricoz Innovation</p><div className="flex flex-wrap items-center gap-x-4"><Button tone="quiet" className="px-0 text-white hover:bg-ink" onClick={privacy}>Privacy notice</Button><Link href={`mailto:${contact}`} className="break-all"><Icon name="mail" />{contact}</Link></div></div></footer>}
    </div>
    <dialog ref={dialog} onClose={() => { setOverlay(null); previous.current?.focus(); }} aria-labelledby="dialog-title" className={`m-auto w-[calc(100%-2rem)] max-w-content rounded-panel p-6 text-ink backdrop:bg-admin/60 ${panel}`}>
      {overlay && <><div className="flex items-start justify-between gap-4"><Heading id="dialog-title">{overlay.title}</Heading><Button tone="secondary" className="shrink-0 px-3" aria-label="Close dialog" onClick={() => dialog.current?.close()}><Icon name="close" /></Button></div><p className="mt-3 leading-relaxed text-muted">{overlay.copy}</p>{overlay.notice && <div className="mt-4"><Notice>{overlay.notice}</Notice></div>}</>}
    </dialog>
  </>;
}
