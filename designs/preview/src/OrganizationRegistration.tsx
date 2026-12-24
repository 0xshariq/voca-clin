import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Heading, IconButton, Input, Select, TextArea, panel } from "./design-system";

export const organizationScenarios = [
  ["draft", "Editable draft"], ["signed-out", "Sign-in required"], ["contact-check", "Contact verification"],
  ["submitted", "Submitted · read-only"], ["review", "Under review"], ["flagged", "Additional information · flagged sections"],
  ["full-edit", "Additional information · full editing"], ["locked-request", "Additional information · editing restricted"], ["rejected", "Rejected · resubmission permitted"],
  ["restricted", "Rejected · resubmission restricted"], ["approved", "Approved · MFA required"],
  ["save-error", "Draft save failure"], ["submit-error", "Submission failure"],
] as const;
export type OrganizationScenario = (typeof organizationScenarios)[number][0];
const steps = [["Authorized representative", "Contact and authority"], ["Institution information", "Organization details"], ["Verification evidence", "Requirements and documents"], ["Review and declaration", "Confirm before submitting"], ["Application status", "Track your application"]] as const;
type Phase = "Draft" | "Submitted" | "Under review" | "Additional information required" | "Approved" | "Rejected";
type Verification = "email" | "phone" | "mfa";
type Section = 0 | 1 | 2;
type FieldKey = keyof typeof sampleDetails;

const sampleDetails = {
  name: "Ananya Rao", email: "ananya.rao@cedarbridge.example", phone: "+91 00000 00000", designation: "Clinical Education Lead", department: "Clinical Education",
  country: "IN", institution: "Cedarbridge College of Health Sciences", legalName: "Cedarbridge Health Education Foundation", type: "Training institute",
  address: "14 Example Avenue", subdivision: "Karnataka", city: "Bengaluru", postal: "000000", website: "https://cedarbridge.example",
  domain: "cedarbridge.example", learners: "120", authority: "authority-1", registration: "DEMO-REG-024", license: "",
};
const rollout = {
  countries: [{ code: "IN", label: "India" }],
  address: { subdivisionLabel: "State or union territory", postalLabel: "Postal code", subdivisions: ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"] },
  types: ["University", "Medical college", "Nursing college", "Hospital", "Training institute", "Other eligible healthcare organization"],
};
type Requirement = { id: string; title: string; description: string; required: boolean; kind?: "domain" };
const sampleRequirements: Requirement[] = [
  { id: "registration", title: "Registration certificate", description: "Evidence of the institution’s legal registration.", required: true },
  { id: "license", title: "Institutional license", description: "An operating license, if applicable to this institution.", required: false },
  { id: "accreditation", title: "Accreditation or affiliation evidence", description: "Evidence of any academic recognition claimed in this application.", required: false },
  { id: "authorization", title: "Representative authorization letter", description: "Evidence that the institution has authorized you to act on its behalf.", required: true },
  { id: "domain", title: "Institutional domain verification", description: "Confirm that your institution controls its official domain.", required: false, kind: "domain" },
];
const extraRequirement: Requirement = { id: "additional", title: "Additional authorization evidence", description: "Provide a document showing who authorized you to represent the institution.", required: true };
const sampleAuthorities = [{ id: "authority-1", label: "Cedarbridge Regional Register (example)" }, { id: "authority-2", label: "Regional Education Register (example)" }];
type Evidence = { file?: string; status: "Attached" | "Verified" | "Needs replacement"; issue?: string };
const initialEvidence: Record<string, Evidence> = { registration: { file: "cedarbridge-registration-sample.pdf", status: "Attached" } };
const reviewEvidence: Record<string, Evidence> = {
  registration: { file: "cedarbridge-registration-sample.pdf", status: "Verified" },
  authorization: { file: "cedarbridge-authorization-sample.pdf", status: "Attached" },
};
const flaggedEvidence: Record<string, Evidence> = { ...reviewEvidence, authorization: { file: "cedarbridge-authorization-sample.pdf", status: "Needs replacement", issue: "The signature is not legible. Replace the letter with a clear copy that includes the signature." } };
const issueDescription = "Replace the authorization letter and attach the additional evidence requested below.";
const demoCode = "246810";
const applicationCopy: Record<Phase, string> = {
  Draft: "Your application has not been submitted. You can return to your draft to finish it.",
  Submitted: "Your application has been received and is awaiting review.",
  "Under review": "Your application is being reviewed. You can still view your submitted information.",
  "Additional information required": "Review the request below and update the sections you can edit.",
  Approved: "Your organization has been approved. Access to the workspace still depends on your role and permissions.",
  Rejected: "This application was not approved. See the reason and available next steps below.",
};

function Glyph({ icon, className = "size-5" }: { icon: "building" | "lock" | "file" | "check" | "info" | "close" | "upload"; className?: string }) {
  const paths = { building: "M3 9h18M5 10v8m5-8v8m4-8v8m5-8v8M3 20h18M12 3l9 5H3l9-5Z", lock: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z", file: "M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h8", check: "m4 12 5 5L20 6", info: "M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z", close: "m5 5 14 14M19 5 5 19", upload: "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6" };
  return <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[icon]} /></svg>;
}
function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "positive" | "attention" }) {
  return <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold text-ink ${tone === "positive" ? "bg-soft-teal" : tone === "attention" ? "bg-amber/35" : "bg-canvas"}`}>{children}</span>;
}
function Callout({ children, attention = false, locked = false }: { children: ReactNode; attention?: boolean; locked?: boolean }) {
  return <div className={`flex items-start gap-3 rounded-action border p-4 leading-relaxed ${attention ? "border-amber bg-amber/15" : "border-line bg-soft-teal/50"}`}><Glyph icon={locked ? "lock" : "info"} className="mt-0.5 size-4 shrink-0 text-brand" /><div className="min-w-0">{children}</div></div>;
}
function FormField({ id, title, children, wide, help, error }: { id: string; title: string; children: ReactNode; wide?: boolean; help?: string; error?: string }) {
  return <div className={`grid min-w-0 content-start gap-2 ${wide ? "@min-[64rem]:col-span-2" : ""}`}><label htmlFor={id} className="font-semibold">{title}</label>{children}{help && <p id={`${id}-help`} className="text-muted">{help}</p>}{error && <p id={`${id}-error`} className="border-l-4 border-coral pl-2 font-semibold">{error}</p>}</div>;
}
function EvidenceCard({ requirement, evidence, request, onSelect, onDomain, invalid }: { requirement: Requirement; evidence?: Evidence; request?: boolean; onSelect: () => void; onDomain: () => void; invalid?: boolean }) {
  const flagged = evidence?.status === "Needs replacement" || request;
  return <article className={`rounded-action border p-4 @min-[64rem]:p-5 ${flagged ? "border-amber bg-amber/10" : "border-line bg-surface"}`}>
    <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-control bg-soft-teal text-brand"><Glyph icon={requirement.kind === "domain" ? "building" : "file"} /></span><div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2"><Heading level={3}>{requirement.title}</Heading><Badge>{requirement.required ? "Required" : "Optional"}</Badge>{request && <Badge tone="attention">Requested</Badge>}</div>
      <p className="mt-1 leading-relaxed text-muted">{requirement.description}</p>
    </div></div>
    {evidence && <div className="mt-3 flex flex-wrap items-center gap-2"><Badge tone={flagged ? "attention" : "positive"}>{evidence.status}</Badge>{evidence.file && <span className="min-w-0 wrap-anywhere text-muted">{evidence.file}</span>}</div>}
    {evidence?.issue && <p className="mt-3 font-semibold">{evidence.issue}</p>}
    {invalid && <p className="mt-3 border-l-4 border-coral pl-2 font-semibold">Provide this evidence before continuing.</p>}
    <Button tone="secondary" className="mt-3 w-full @min-[64rem]:w-auto" aria-label={`${requirement.kind === "domain" ? "Check" : evidence?.file ? "Replace" : "Upload"}: ${requirement.title}`} onClick={requirement.kind === "domain" ? onDomain : onSelect}>
      <Glyph icon={requirement.kind === "domain" ? "check" : "upload"} className="size-4" />{requirement.kind === "domain" ? "Check domain" : evidence?.file ? "Replace document" : "Upload document"}
    </Button>
  </article>;
}

export function OrganizationPreviewControls({ scenario, change }: { scenario: OrganizationScenario; change: (value: OrganizationScenario) => void }) {
  return <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-line bg-canvas p-3">
    <div className="min-w-0"><label className="block font-semibold" htmlFor="org-preview-scenario">Preview scenario</label><p className="mt-1 text-muted">Fictional data only. Verification policy and implementation are pending approval. Use <strong>{demoCode}</strong> for sample verification. Changing the scenario resets the example.</p></div>
    <Select id="org-preview-scenario" className="max-w-sm" value={scenario} onChange={(event) => change(event.target.value as OrganizationScenario)}>{organizationScenarios.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select>
  </div>;
}

type DialogContent = { kind: "verify"; purpose: Verification } | { kind: "document"; requirement: Requirement } | { kind: "info"; title: string; copy: string };
type Props = { active: boolean; scenario: OrganizationScenario; brand: ReactNode; enquiry: () => void; signIn: () => void; learnerSignIn: () => void };
export default function OrganizationRegistration({ active, scenario, brand, enquiry, signIn, learnerSignIn }: Props) {
  const initialPhase: Phase = scenario === "submitted" ? "Submitted" : scenario === "review" ? "Under review" : scenario === "flagged" || scenario === "full-edit" || scenario === "locked-request" ? "Additional information required" : scenario === "approved" ? "Approved" : scenario === "rejected" || scenario === "restricted" ? "Rejected" : "Draft";
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [step, setStep] = useState(initialPhase !== "Draft" ? 4 : scenario === "submit-error" ? 3 : 0);
  const [signedIn, setSignedIn] = useState(scenario !== "signed-out");
  const [fields, setFields] = useState(sampleDetails);
  const [verified, setVerified] = useState({ email: scenario !== "contact-check", phone: scenario !== "contact-check", mfa: false });
  const [evidence, setEvidence] = useState(initialPhase === "Additional information required" || scenario === "rejected" ? flaggedEvidence : initialPhase !== "Draft" || scenario === "submit-error" ? reviewEvidence : initialEvidence);
  const [representative, setRepresentative] = useState(initialPhase !== "Draft" || scenario === "submit-error");
  const [viewingApplication, setViewingApplication] = useState(false);
  const [declarations, setDeclarations] = useState({ accurate: false, authorized: false, terms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const [savedStep, setSavedStep] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dialogContent, setDialogContent] = useState<DialogContent | null>(null);
  const [code, setCode] = useState("");
  const [dialogMessage, setDialogMessage] = useState("");
  const [dialogError, setDialogError] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const moved = useRef(false);
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const requiresCorrection = scenario === "flagged" || scenario === "full-edit" || scenario === "locked-request";
  const editable: Section[] = phase === "Draft" || (phase === "Additional information required" && scenario === "full-edit") || (phase === "Rejected" && scenario === "rejected") ? [0, 1, 2] : phase === "Additional information required" && scenario !== "locked-request" ? [2] : [];
  const canResubmit = phase !== "Draft" && editable.length > 0;
  const readOnly = step === 3 && phase !== "Draft" && (viewingApplication || !canResubmit);
  const requirements = requiresCorrection ? [...sampleRequirements, extraRequirement] : sampleRequirements;
  const formGrid = "grid gap-5 @min-[64rem]:grid-cols-2";
  const sectionPanel = `${panel} grid gap-5 p-4 @min-[64rem]:p-6`;

  useEffect(() => () => clearTimeout(pendingTimer.current), []);
  useEffect(() => { if (moved.current) { document.getElementById("organization-step-heading")?.focus(); moved.current = false; } }, [step, signedIn]);
  useEffect(() => { if (dialogContent && !dialog.current?.open) dialog.current?.showModal(); }, [dialogContent]);

  function go(next: number) {
    setErrors({});
    setFeedback(null);
    if (step !== next) { moved.current = true; setStep(next); }
  }
  function open(content: DialogContent) {
    returnTo.current = document.activeElement as HTMLElement;
    setCode(""); setDialogMessage(""); setDialogError(false); setUploadFailed(false);
    setDialogContent(content);
  }
  function change(key: FieldKey, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    if (key === "email" || key === "phone") setVerified((current) => ({ ...current, [key]: false }));
    if (key === "domain") setEvidence(({ domain: _obsolete, ...current }) => current);
  }
  function validate(section: Section) {
    const next: Record<string, string> = {};
    const needed: FieldKey[] = section === 0 ? ["name", "email", "phone", "designation", "department"] : section === 1 ? ["institution", "country", "type", "address", "subdivision", "city", "postal", "learners"] : [];
    needed.forEach((key) => { if (!fields[key].trim()) next[key] = "Enter or select a value."; });
    if (section === 0) {
      if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) next.email = "Enter a valid email address.";
      if (!verified.email || !verified.phone) next.contacts = "Verify your work email and phone before continuing.";
      if (!representative) next.representative = "Confirm that you are authorized to represent this institution.";
    }
    if (section === 1 && fields.learners && (!Number.isInteger(Number(fields.learners)) || Number(fields.learners) < 0)) next.learners = "Enter a whole number of learners.";
    if (section === 2) requirements.forEach((item) => { if (item.required && (!evidence[item.id] || evidence[item.id].status === "Needs replacement")) next[item.id] = "Evidence required."; });
    return next;
  }
  function forward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      const next = validate(step as Section);
      if (Object.keys(next).length) { setErrors(next); return; }
      const target = phase === "Draft" ? step + 1 : 3;
      go(target);
      return;
    }
    const invalidSection = editable.find((index) => Object.keys(validate(index)).length > 0);
    if (invalidSection !== undefined) { go(invalidSection); setErrors(validate(invalidSection)); return; }
    if (!Object.values(declarations).every(Boolean)) { setErrors({ declarations: "Confirm each declaration before submitting." }); return; }
    setErrors({});
    setSubmitting(true);
    pendingTimer.current = setTimeout(() => {
      setSubmitting(false);
      if (scenario === "submit-error" && !submitFailed) {
        setSubmitFailed(true);
        setFeedback({ text: "We couldn’t submit your application. Your changes are still here. Try again.", error: true });
        return;
      }
      setPhase("Submitted"); setDeclarations({ accurate: false, authorized: false, terms: false }); go(4);
      setFeedback({ text: "Application submission previewed. No application was sent." });
    }, 350);
  }
  function save() {
    if (scenario === "save-error" && !saveFailed) {
      setSaveFailed(true); setFeedback({ text: "We couldn’t save your draft. Your changes are still here. Try again.", error: true }); return;
    }
    setSavedStep(step); go(4); setFeedback({ text: "Draft saved in this preview session. Resume where you left off." });
  }
  function field(key: FieldKey, title: string, options?: { required?: boolean; type?: string; wide?: boolean; help?: string; options?: readonly (string | { id: string; label: string })[]; multiline?: boolean }) {
    const id = `organization-${key}`;
    const describedBy = [options?.help && `${id}-help`, errors[key] && `${id}-error`].filter(Boolean).join(" ") || undefined;
    const control = { id, value: fields[key], "aria-invalid": !!errors[key], "aria-describedby": describedBy, required: options?.required };
    return <FormField id={id} title={`${title}${options?.required ? " *" : ""}`} wide={options?.wide} help={options?.help} error={errors[key]}>
      {options?.options ? <Select {...control} onChange={(event) => change(key, event.target.value)}><option value="">Select {title.toLowerCase()}</option>{options.options.map((item) => { const value = typeof item === "string" ? item : item.id; return <option value={value} key={value}>{typeof item === "string" ? item : item.label}</option>; })}</Select>
        : options?.multiline ? <TextArea {...control} onChange={(event) => change(key, event.target.value)} /> : <Input {...control} type={options?.type ?? "text"} onChange={(event) => change(key, event.target.value)} />}
    </FormField>;
  }
  function contactField(key: "email" | "phone", title: string) {
    return <div className="min-w-0">{field(key, title, { required: true, type: key === "email" ? "email" : "tel" })}<div className="mt-2 flex flex-wrap items-center gap-2">
      <Badge tone={verified[key] ? "positive" : "attention"}>{verified[key] ? "Verified" : "Not verified"}</Badge>
      {!verified[key] && <Button tone="secondary" onClick={() => open({ kind: "verify", purpose: key })}>Verify {key === "email" ? "email" : "phone"}</Button>}
    </div></div>;
  }
  function declaration(id: string, label: string, value: boolean, setValue: (state: boolean) => void) {
    return <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><Input id={id} className="mt-0.5" type="checkbox" checked={value} onChange={(event) => setValue(event.target.checked)} /><span>{label}</span></label>;
  }
  const summary = [
    { id: 0 as const, content: [["Full name", fields.name], ["Official work email", fields.email], ["Phone number", fields.phone], ["Designation", fields.designation], ["Department", fields.department]] },
    { id: 1 as const, content: [["Country", rollout.countries.find(({ code }) => code === fields.country)?.label ?? ""], ["Official institution name", fields.institution], ["Legal registered name", fields.legalName], ["Institution type", fields.type], ["Registered address", [fields.address, fields.city, fields.subdivision, fields.postal].filter(Boolean).join(", ")], ["Official website", fields.website], ["Official domain", fields.domain], ["Approximate learner count", fields.learners]] },
    { id: 2 as const, content: [["Registration authority", sampleAuthorities.find(({ id }) => id === fields.authority)?.label ?? ""], ["Registration number", fields.registration], ["License number", fields.license], ...requirements.map(({ id, title }) => [title, evidence[id]?.file ?? (evidence[id]?.status === "Verified" ? "Verified" : "")])] },
  ];
  const summaryPanels = summary.map(({ id, content }) => <section key={id} className={`${panel} p-4 @min-[64rem]:p-5`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><Heading level={3}>{steps[id][0]}</Heading>{!readOnly && editable.includes(id) && <Button tone="secondary" onClick={() => go(id)} aria-label={`Edit ${steps[id][0].toLowerCase()}`}>Edit</Button>}</div>
    <dl className="mt-3 grid gap-3 @min-[64rem]:grid-cols-2">{content.map(([label, value]) => <div key={label} className="min-w-0"><dt className="font-semibold">{label}</dt><dd className="mt-0.5 wrap-anywhere text-muted">{value || "Not provided"}</dd></div>)}</dl>
  </section>);
  const currentTitle = !signedIn ? "Use your VocaClin account" : step === 3 && readOnly ? "Submitted application" : steps[step][0];

  return <main id={active ? "screen-main" : undefined} tabIndex={-1} className="min-h-screen @min-[64rem]:grid @min-[64rem]:grid-cols-4">
    <aside className="hidden flex-col gap-8 bg-ink px-6 py-8 text-white @min-[64rem]:flex @min-[76rem]:px-10 @min-[76rem]:py-10">
      {brand}
      <div><span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber"><Glyph icon="building" className="size-4" /> Organization setup</span><p className="mt-4 font-heading text-2xl font-bold leading-snug">Set up your organization on VocaClin.</p></div>
      <ol aria-label="Application steps" className="grid gap-4">{steps.map(([label, description], index) => <li aria-current={index === step ? "step" : undefined} key={label} className="flex items-start gap-3">
        <span className={`grid size-8 shrink-0 place-items-center rounded-full font-semibold ${index === step ? "bg-amber text-ink" : "bg-white/10 text-white"}`}>{index + 1}</span><div><p className="font-semibold">{label}</p><p className="mt-1 text-soft-teal">{description}</p></div>
      </li>)}</ol>
      <div className="mt-auto rounded-panel border border-white/15 bg-white/10 p-4"><p className="font-semibold">Joining an existing institution?</p><p className="mt-1 text-soft-teal">Use the invitation from your institution and sign in with your existing VocaClin account.</p></div>
    </aside>
    <div className="min-w-0 @min-[64rem]:col-span-3">
      <header className="border-b border-line bg-surface @min-[64rem]:hidden">
        <div className="mx-auto flex min-h-16 max-w-content flex-wrap items-center justify-between gap-2 px-4">{brand}<span className="font-semibold">Step {step + 1} of {steps.length}</span></div>
        <div className="mx-auto max-w-content px-4 pb-4"><ol aria-label="Application steps" className="grid grid-cols-5 gap-2">{steps.map(([label], index) => <li key={label} aria-current={index === step ? "step" : undefined} className={`h-1.5 rounded-full ${index === step ? "bg-brand" : index < step ? "bg-soft-teal" : "bg-line"}`}><span className="sr-only">{label}</span></li>)}</ol></div>
      </header>
      <div className="mx-auto w-full max-w-content px-4 py-6 @min-[64rem]:max-w-2xl @min-[64rem]:px-8 @min-[64rem]:py-10">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-brand">Institution registration <span className="hidden @min-[64rem]:inline">· Step {step + 1} of {steps.length}</span></p><Badge tone={phase === "Approved" ? "positive" : phase === "Rejected" || phase === "Additional information required" ? "attention" : "neutral"}>{phase}</Badge></div>
        <Heading id="organization-step-heading" tabIndex={-1} level={1} className="mt-2 scroll-mt-6">{currentTitle}</Heading>
        <p className="mt-2 text-base leading-relaxed text-muted">{!signedIn ? "Sign in with your existing VocaClin account to start setting up an organization." : ["Use the same VocaClin identity you use for personal learning. Tell us who will represent this institution.", "Tell us about the institution you are authorized to represent.", "Provide the evidence requested for your institution and your authority to represent it.", readOnly ? "You can review your submitted information here." : "Check your information and confirm your declarations.", fields.institution][step]}</p>
        {(!signedIn || step < 2) && <div className="mt-5"><Callout><p className="font-semibold">Institution registration is currently available in India only.</p><Button tone="quiet" className="mt-1 px-0 underline underline-offset-4" onClick={enquiry}>Outside India? Send an institutional enquiry</Button></Callout></div>}
        {feedback && <div className="mt-5" role={feedback.error ? "alert" : "status"}><Callout attention={feedback.error}>{feedback.text}</Callout></div>}
        {!signedIn ? <div className="mt-6 grid gap-4">
          <section className={sectionPanel}><Heading>Sign in to start</Heading><p className="text-muted">No prior enquiry or setup invitation is required. Joining an existing institution is a separate process.</p>
            <Button onClick={() => { moved.current = true; setSignedIn(true); setFeedback({ text: "Signed-in example opened. No account was authenticated." }); }}>Continue with VocaClin</Button>
          </section>
          <Button tone="quiet" onClick={learnerSignIn}>Go to learner sign-in</Button>
        </div> : step < 4 ? <form noValidate onSubmit={forward} className="mt-6 grid gap-5">
          {Object.values(errors).some(Boolean) && <div role="alert"><Callout attention>{errors.declarations || "Review the highlighted items before continuing."}</Callout></div>}
          {step === 0 && <section className={sectionPanel}>
            <div><Heading>Representative details</Heading><p className="mt-1 wrap-anywhere text-muted">Signed in as <strong>ananya.rao@cedarbridge.example</strong>. Your name and work email are prefilled from your account.</p></div>
            <div className={formGrid}>{field("name", "Full name", { required: true, wide: true })}{contactField("email", "Official work email")}{contactField("phone", "Phone number")}{field("designation", "Designation", { required: true })}{field("department", "Department", { required: true })}</div>
            <div>{declaration("organization-representative", "I am authorized to represent this institution.", representative, setRepresentative)}
              {(errors.representative || errors.contacts) && <p className="border-l-4 border-coral pl-2 font-semibold">{errors.representative || errors.contacts}</p>}</div>
            <p className="text-muted">If you’re joining an existing organization, use the invitation you received instead.</p>
          </section>}
          {step === 1 && <section className={sectionPanel}><Heading>Institution details</Heading><div className={formGrid}>
            {field("country", "Country", { required: true, wide: true, options: rollout.countries.map(({ code, label }) => ({ id: code, label })) })}
            {field("institution", "Official institution name", { required: true, wide: true })}{field("legalName", "Legal registered name", { help: "Enter if applicable." })}
            {field("type", "Institution type", { required: true, options: rollout.types })}
            {field("address", "Registered address", { required: true, multiline: true, wide: true })}
            {field("subdivision", rollout.address.subdivisionLabel, { required: true, options: rollout.address.subdivisions })}
            {field("city", "City", { required: true })}{field("postal", rollout.address.postalLabel, { required: true })}
            {field("learners", "Approximate learner count", { type: "number", required: true })}
            {field("website", "Official website", { type: "url", help: "Enter if available." })}{field("domain", "Official institutional domain", { help: "Enter if available." })}
          </div></section>}
          {step === 2 && <>
            {phase === "Additional information required" && <Callout attention><p className="font-semibold">Action required · Verification evidence</p><p className="mt-1">{issueDescription}</p></Callout>}
            <section className={sectionPanel}><Heading>Registration details</Heading><div className={formGrid}>
              {field("authority", "Registration authority", { wide: true, options: sampleAuthorities })}
              {field("registration", "Registration number")}{field("license", "License number", { help: "Enter if applicable." })}
            </div></section>
            <section aria-label="Document requirements" className="grid gap-3">{[...requirements].sort((a, b) => Number(b.id === "additional" || evidence[b.id]?.status === "Needs replacement") - Number(a.id === "additional" || evidence[a.id]?.status === "Needs replacement")).map((item) => <EvidenceCard key={item.id} requirement={item} evidence={evidence[item.id]} request={item.id === "additional"} invalid={!!errors[item.id]}
              onSelect={() => open({ kind: "document", requirement: item })}
              onDomain={() => {
                if (!fields.domain.trim()) { setFeedback({ text: "Add the official institution domain before checking verification.", error: true }); return; }
                setEvidence((current) => ({ ...current, [item.id]: { status: "Verified" } })); setFeedback({ text: "Domain verification is complete for this example." });
              }} />)}</section>
          </>}
          {step === 3 && <>
            {summaryPanels}
            {!readOnly && <section className={sectionPanel}><Heading>Declarations</Heading><div>
              {declaration("organization-accurate", "I confirm that the information provided is accurate.", declarations.accurate, (accurate) => setDeclarations((old) => ({ ...old, accurate })))}
              {declaration("organization-authorized", "I confirm that I am authorized to submit this application for the institution.", declarations.authorized, (authorized) => setDeclarations((old) => ({ ...old, authorized })))}
              {declaration("organization-terms", "I accept the applicable institution terms and acknowledge the privacy notice.", declarations.terms, (terms) => setDeclarations((old) => ({ ...old, terms })))}
              <div className="flex flex-wrap gap-x-4"><Button tone="quiet" className="px-0 underline underline-offset-4" onClick={() => open({ kind: "info", title: "Institution terms", copy: "The applicable institution terms are not included in this preview." })}>Institution terms</Button><Button tone="quiet" className="px-0 underline underline-offset-4" onClick={() => open({ kind: "info", title: "Privacy notice", copy: "The applicable privacy notice is not included in this preview." })}>Privacy notice</Button></div>
            </div><Callout locked>Submitting this application does not activate your organization. Institutional management stays unavailable until approval.</Callout></section>}
          </>}
          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && (step > 0 || phase !== "Draft") && <Button tone="secondary" disabled={submitting} onClick={() => go(phase === "Draft" ? step - 1 : 4)}>Back</Button>}
            {phase === "Draft" && <Button tone="secondary" disabled={submitting} onClick={save}>Save draft and exit</Button>}
            {readOnly ? <Button onClick={() => go(4)}>Back to application status</Button> : <Button type="submit" className="grow @min-[64rem]:ml-auto @min-[64rem]:grow-0" disabled={submitting}>{submitting ? "Submitting…" : step !== 3 ? (phase === "Draft" ? "Continue" : "Review changes") : phase === "Draft" ? "Submit application" : "Resubmit application"}</Button>}
          </div>
        </form> : <div className="mt-6 grid gap-5">
          <section className={sectionPanel}>
            <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-action bg-soft-teal text-brand"><Glyph icon={phase === "Approved" ? "check" : "file"} /></span><div><Heading>{phase === "Submitted" ? "Application submitted" : phase === "Draft" ? "Your draft" : phase}</Heading><p className="mt-1 leading-relaxed text-muted">{applicationCopy[phase]}</p></div></div>
            {phase !== "Draft" && <p className="text-muted">Application reference: <strong className="font-semibold text-ink">VOC-ORG-024</strong></p>}
            {phase === "Additional information required" && <Callout attention><p className="font-semibold">Verification evidence needs attention</p><p className="mt-1">{issueDescription}</p>{!canResubmit && <p className="mt-2 font-semibold">Editing and resubmission are not available for this application.</p>}</Callout>}
            {phase === "Rejected" && <Callout attention><p className="font-semibold">Reason for rejection</p><p className="mt-1">The application did not establish the representative’s authority to act for the institution.</p>{!canResubmit && <p className="mt-2 font-semibold">Resubmission is not available for this application.</p>}</Callout>}
            <div className="flex flex-wrap gap-2">
              {phase === "Draft" ? <Button onClick={() => go(savedStep)}>Resume draft</Button> : <Button tone="secondary" onClick={() => { setViewingApplication(true); go(3); }}>View application</Button>}
              {phase === "Additional information required" && canResubmit && <Button onClick={() => { setViewingApplication(false); go(2); }}>Update requested evidence</Button>}
              {phase === "Additional information required" && editable.length === 3 && <Button tone="secondary" onClick={() => { setViewingApplication(false); go(0); }}>Edit full application</Button>}
              {phase === "Rejected" && canResubmit && <Button onClick={() => { setViewingApplication(false); go(2); }}>Make corrections</Button>}
            </div>
          </section>
          {phase === "Approved" ? <section className={sectionPanel}><Heading>Administrative access</Heading><p className="text-muted">{verified.mfa ? "Your security check is complete. Workspace permissions still depend on your assigned role." : "Complete multi-factor authentication before opening administrative tools."}</p>
            <Button onClick={() => verified.mfa ? open({ kind: "info", title: "Workspace access", copy: "Your security check is complete for this preview. No real workspace or permissions have been granted." }) : open({ kind: "verify", purpose: "mfa" })}>{verified.mfa ? "Continue to workspace" : "Continue with MFA"}</Button>
          </section> : <Callout locked><p className="font-semibold">Institution management is not available yet.</p><p className="mt-1">Member invitations, cohorts, assignments, examinations, and institutional reporting require approval. Personal learning access is separate.</p></Callout>}
        </div>}
      </div>
      {step === 0 && <div className="mx-auto max-w-2xl px-4 pb-6 @min-[64rem]:px-8"><Button tone="quiet" className="px-0 underline underline-offset-4" onClick={signIn}>Already belong to an institution? Sign in</Button></div>}
    </div>
    <dialog ref={dialog} aria-labelledby="organization-dialog-title" className={`${panel} m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto p-5 text-ink backdrop:bg-admin/60`} onClose={() => { setDialogContent(null); const trigger = returnTo.current; (trigger?.isConnected ? trigger : document.getElementById("organization-step-heading"))?.focus(); }}>
      {dialogContent && <><div className="flex items-start justify-between gap-3"><Heading id="organization-dialog-title">{dialogContent.kind === "verify" ? dialogContent.purpose === "mfa" ? "Multi-factor authentication" : `Verify your ${dialogContent.purpose === "email" ? "work email" : "phone number"}` : dialogContent.kind === "document" ? dialogContent.requirement.title : dialogContent.title}</Heading><IconButton aria-label="Close dialog" className="shrink-0" onClick={() => dialog.current?.close()}><Glyph icon="close" /></IconButton></div>
        {dialogContent.kind === "info" ? <p className="mt-3 leading-relaxed text-muted">{dialogContent.copy}</p>
          : dialogContent.kind === "document" ? <div className="mt-4 grid gap-3">
            <p className="text-muted">Select an example document to preview this upload. Don’t attach real records.</p>
            <div className="rounded-action border border-dashed border-line bg-canvas p-3 wrap-anywhere"><span className="font-semibold">{`cedarbridge-${dialogContent.requirement.id}-sample.pdf`}</span><p className="mt-0.5 text-muted">Example PDF</p></div>
            {dialogError && <p role="alert" className="border-l-4 border-coral pl-2 font-semibold">{dialogMessage}</p>}
            <Button onClick={() => {
              const { id } = dialogContent.requirement;
              if (requiresCorrection && id === "additional" && !uploadFailed) { setUploadFailed(true); setDialogError(true); setDialogMessage("The document couldn’t be attached. Try again."); return; }
              setEvidence((old) => ({ ...old, [id]: { status: "Attached", file: `cedarbridge-${id}-sample.pdf` } }));
              setErrors((old) => ({ ...old, [id]: "" })); dialog.current?.close();
            }}>{evidence[dialogContent.requirement.id]?.file ? "Replace with sample document" : "Attach sample document"}</Button>
          </div> : <form className="mt-4 grid gap-3" onSubmit={(event) => {
            event.preventDefault();
            if (code !== demoCode) { setDialogError(true); setDialogMessage("That code could not be verified. Check the code and try again."); return; }
            const purpose = dialogContent.purpose;
            setVerified((old) => ({ ...old, [purpose]: true })); setErrors((old) => ({ ...old, contacts: "" })); dialog.current?.close();
          }}>
            <p className="text-muted">{dialogContent.purpose === "mfa" ? "Enter your verification code to complete the security check." : `Enter the verification code for ${dialogContent.purpose === "email" ? fields.email : fields.phone}.`}</p>
            <FormField id="organization-code" title="Verification code"><Input id="organization-code" autoFocus type={dialogContent.purpose === "mfa" ? "password" : "text"} inputMode="numeric" maxLength={6} value={code} aria-invalid={dialogError} aria-describedby={dialogMessage ? "organization-code-message" : undefined} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /></FormField>
            {dialogMessage && <p id="organization-code-message" role={dialogError ? "alert" : "status"} className="text-ink">{dialogMessage}</p>}
            <Button type="submit">Verify code</Button>
            {dialogContent.purpose !== "mfa" && <Button tone="quiet" onClick={() => { setCode(""); setDialogError(false); setDialogMessage("Code request previewed. No message was sent."); }}>Request a new code</Button>}
          </form>}
      </>}
    </dialog>
  </main>;
}
