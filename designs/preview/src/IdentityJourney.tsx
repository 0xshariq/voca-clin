import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Heading, Link, Select, panel, wrap } from "./design-system";

export const identityViews = [
  { id: "verification", name: "Verification and provider return" },
  { id: "recovery", name: "Account recovery" },
  { id: "staff-signin", name: "Staff sign-in and MFA" },
  { id: "session", name: "Session warning and reauthentication" },
] as const;
export const experienceView = { id: "experiences", name: "Experience and institution switching" } as const;
export type IdentityView = typeof identityViews[number]["id"];
export type IdentityOutcome = "success" | "failed" | "expired";
export type SessionStage = "learner-warning" | "learner-expired" | "staff-warning" | "staff-expired" | "staff-fresh";
export type InstitutionAvailability = "available" | "none" | "withdrawn";
type IdentityDestination = IdentityView | "signin" | "signup" | "dashboard";
const sessionStages: readonly [SessionStage, string][] = [
  ["learner-warning", "Learner · expiry warning"], ["learner-expired", "Learner · expired session"], ["staff-warning", "Staff · expiry warning"], ["staff-expired", "Staff · expired session"], ["staff-fresh", "Staff · fresh authentication required"],
];
export function IdentityControls({ view, outcome, setOutcome, session, setSession }: { view: IdentityView; outcome: IdentityOutcome; setOutcome: (value: IdentityOutcome) => void; session: SessionStage; setSession: (value: SessionStage) => void }) {
  return <div className="flex w-full flex-wrap items-end gap-3 rounded-control border border-line bg-canvas p-3">
    {view === "session" && <label className="grid gap-1 font-semibold">Session scenario<Select value={session} onChange={(event) => setSession(event.target.value as SessionStage)}>{sessionStages.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select></label>}
    <label className="grid gap-1 font-semibold">Simulated provider outcome<Select value={outcome} onChange={(event) => setOutcome(event.target.value as IdentityOutcome)}><option value="success">Successful return</option><option value="failed">Provider could not complete the request</option><option value="expired">Expired request</option></Select></label>
  </div>;
}

const descriptions: Record<IdentityView, { heading: string; label: string; lead: string }> = {
  verification: { heading: "Verify your email", label: "Account verification", lead: "Clerk handles email verification and returns you to VocaClin. Try the handoff with a fictional sign-up." },
  recovery: { heading: "Recover your account", label: "Personal account", lead: "Return to the same VocaClin account. Clerk handles available recovery methods; this preview does not ask for an email, password or code." },
  "staff-signin": { heading: "Staff sign-in", label: "Platform Operations", lead: "Staff use a separate sign-in entry point. Multi-factor authentication is required before any staff workspace is available." },
  session: { heading: "Your session is about to end", label: "Session safety", lead: "Return through secure sign-in when needed. No countdown or session enforcement runs in this canvas." },
};

export default function IdentityJourney({ view, outcome, session, brand, icon, go }: { view: IdentityView; outcome: IdentityOutcome; session: SessionStage; brand: ReactNode; icon: ReactNode; go: (view: IdentityDestination) => void }) {
  const [step, setStep] = useState<"entry" | "handoff" | "mfa" | "factor-recovery" | "success" | "failed" | "expired">("entry");
  const [factor, setFactor] = useState<"passkey" | "authenticator">("passkey");
  const main = useRef<HTMLElement>(null);
  const focusNext = useRef(false);
  useEffect(() => { if (focusNext.current) { main.current?.focus(); focusNext.current = false; } }, [step]);
  const staffSession = session.startsWith("staff");
  const staff = view === "staff-signin" || (view === "session" && staffSession);
  const back = staff && view !== "staff-signin" ? "staff-signin" : "signin";
  const info = descriptions[view];

  function move(next: typeof step) { focusNext.current = true; setStep(next); }
  const heading = step === "handoff" ? "Continue with Clerk" :
    step === "mfa" ? "Verify a second factor" :
    step === "factor-recovery" ? "Recover staff access" :
    step === "failed" ? "We couldn’t complete the handoff" :
    step === "expired" ? "This request expired" :
    step === "success" ? (view === "verification" ? "Verification return previewed" : view === "recovery" ? "Recovery return previewed" : view === "session" ? "Reauthentication previewed" : "Staff sign-in previewed") :
    view === "session" && session.endsWith("expired") ? "Your session has ended" :
    view === "session" && session === "staff-fresh" ? "Sign in again to continue" : info.heading;
  const entryCopy = view !== "session" ? info.lead :
    session === "staff-fresh" ? "A sensitive staff action requires fresh authentication. Returning from sign-in does not automatically perform the action." :
    session.endsWith("expired") ? "Sign in again to continue. This preview doesn’t restore or submit a pending action." : info.lead;

  function complete() {
    if (outcome !== "success") move(outcome);
    else if (step === "handoff" && staff) move("mfa");
    else move("success");
  }

  return <>
    <header className="border-b border-line bg-surface"><div className={`${wrap} flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2`}>{brand}<Link href={`#${back}`} className="font-semibold text-brand" onClick={(event) => { event.preventDefault(); go(back); }}>{back === "staff-signin" ? "Back to staff sign-in" : "Back to sign-in"}</Link></div></header>
    <main id="screen-main" ref={main} tabIndex={-1} aria-labelledby="identity-title" className="mx-auto grid w-full max-w-lg gap-4 px-4 py-8 @min-[64rem]:py-16">
      <section className={`${panel} grid gap-4 p-5 @min-[64rem]:p-8`}>
        <div className="flex flex-wrap items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-soft-teal text-brand">{icon}</span><span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold">{info.label} · Preview</span></div>
        <Heading level={1} id="identity-title">{heading}</Heading>
        {step === "entry" && <>
          <p className="leading-relaxed text-muted">{entryCopy}</p>
          {view === "session" && <div className="rounded-action bg-amber/35 p-4 text-ink"><p className="font-semibold">{staffSession ? "Staff session limits" : "Learner session limits"}</p><p className="mt-1">{staffSession ? "15 minutes of inactivity · 12 hours absolute" : "30 minutes of inactivity · 30 days absolute"}. The warning lead time is not defined here.</p></div>}
          <Button onClick={() => move("handoff")}>{view === "verification" ? "Preview verification with Clerk" : view === "recovery" ? "Preview account recovery" : view === "session" ? "Preview signing in again" : "Preview staff sign-in with Clerk"}</Button>
          {view === "verification" && <Button tone="secondary" onClick={() => go("signup")}>Use a different email in sign-up</Button>}
          {view === "session" && !staffSession && <Button tone="secondary" onClick={() => go("signin")}>Leave session preview</Button>}
        </>}
        {step === "handoff" && <>
          <p className="leading-relaxed text-muted">{view === "verification" ? "In the live product, complete the verification step in Clerk. No real code or email is requested here." : view === "recovery" ? "In the live product, Clerk would show the available recovery methods. This preview does not send a reset message or disclose whether an account exists." : "In the live product, Clerk verifies your identity before returning to VocaClin. Use the canvas control above to choose the simulated outcome."}</p>
          <Button onClick={complete}>{staff ? "Preview return to staff MFA" : "Preview provider return"}</Button>
          <Button tone="secondary" onClick={() => move("entry")}>Cancel handoff</Button>
        </>}
        {step === "mfa" && <>
          <p className="text-muted">Passkeys are preferred. An authenticator app is supported. This preview doesn’t register a device or request a one-time code.</p>
          <label className="grid gap-1.5 font-semibold">Authentication method<Select value={factor} onChange={(event) => setFactor(event.target.value as typeof factor)}><option value="passkey">Passkey</option><option value="authenticator">Authenticator app</option></Select></label>
          <Button onClick={complete}>Preview {factor === "passkey" ? "passkey" : "authenticator app"} completion</Button>
          <Button tone="secondary" onClick={() => move("factor-recovery")}>I can’t use my factor</Button>
        </>}
        {step === "factor-recovery" && <>
          <p className="leading-relaxed text-muted">Staff factor recovery must be audited. No factor is removed or bypassed here, and this preview does not start a recovery request.</p>
          <Button tone="secondary" onClick={() => move("mfa")}>Return to MFA</Button>
        </>}
        {(step === "failed" || step === "expired") && <>
          <p role="alert" className="rounded-action bg-amber/35 p-4">{step === "expired" ? "Start a fresh provider request. An expired request does not verify an account or restore a session." : "No account, factor or session was changed. You can return to the provider preview and try again."}</p>
          <Button onClick={() => move("handoff")}>{step === "expired" ? "Start a fresh handoff" : "Try handoff again"}</Button>
          <Button tone="secondary" onClick={() => move("entry")}>Back to start</Button>
        </>}
        {step === "success" && <>
          <p role="status" className="rounded-action bg-soft-teal p-4">{view === "session" ? "No session was created and no pending action was replayed." : "This is a simulated return. No account was verified or changed, and no access was granted."}</p>
          <Button onClick={() => go(view === "session" && !staffSession ? "dashboard" : back)}>{view === "session" && !staffSession ? "Return to personal home preview" : "Return to sign-in"}</Button>
        </>}
      </section>
      <p className="leading-relaxed text-muted">Design preview only. No credentials are collected, and no messages, requests or security events are sent.</p>
    </main>
  </>;
}

export const sampleInstitutions = [
  { id: "training-college", name: "Sample Training College", detail: "Institution workspace preview" },
  { id: "health-languages", name: "Sample Health Languages Centre", detail: "Institution workspace preview" },
] as const;
export type SampleInstitution = typeof sampleInstitutions[number]["id"];
export type SampleExperience = "personal" | SampleInstitution;

export function availableInstitutions(availability: InstitutionAvailability, withdrawn: SampleInstitution) {
  return availability === "none" ? [] : sampleInstitutions.filter(({ id }) => availability !== "withdrawn" || id !== withdrawn);
}

export function ExperiencePicker({ last, availability, withdrawn, enter }: { last: SampleExperience; availability: InstitutionAvailability; withdrawn: SampleInstitution; enter: (destination: SampleExperience) => void }) {
  const choices = availableInstitutions(availability, withdrawn);
  const remembered = choices.find(({ id }) => id === last);
  return <div className="grid gap-4">
    <header className="rounded-panel bg-ink p-5 text-white @min-[64rem]:p-8"><Heading level={1}>Switch experience</Heading><p className="mt-2 max-w-prose text-soft-teal">Use one VocaClin identity. Your personal learning stays separate from each institution.</p></header>
    {availability === "withdrawn" && <p role="status" className="rounded-action bg-amber/35 p-4">A sample institution is no longer available. Personal home and any remaining sample institution are still available.</p>}
    <div className="grid items-start gap-4 @min-[64rem]:grid-cols-2">
      <section className={`${panel} grid gap-3 p-5`}><Heading>Personal home</Heading><p className="text-muted">Return to your personal learning, goals and activity.</p><Button className="w-fit" onClick={() => enter("personal")}>Go to personal home</Button></section>
      <section className={`${panel} grid gap-3 p-5`}><Heading>Institution workspaces</Heading>
        {choices.length ? <ul className="divide-y divide-line">{choices.map(({ id, name, detail }) => <li key={id} className="grid gap-2 py-3"><p className="font-semibold">{name}</p><p className="text-muted">{detail}</p><Button tone="secondary" className="w-fit" aria-label={`Open ${name}`} onClick={() => enter(id)}>Open workspace</Button></li>)}</ul> : <p className="text-muted">No institution workspaces are available in this scenario. You can still use personal home.</p>}
      </section>
    </div>
    <section className={`${panel} grid gap-3 p-5`}><Heading>Last experience in this canvas</Heading><p className="text-muted">{last === "personal" ? "Personal home" : remembered?.name ?? "The last institution is unavailable. Return to personal home or choose another available workspace."}</p>{remembered && <Button tone="secondary" className="w-fit" onClick={() => enter(remembered.id)}>Return to last institution</Button>}</section>
    <p className="text-muted">Fictional workspaces only. Switching does not change your identity or grant membership. The last choice is remembered only until this canvas reloads. Staff sign-in is separate.</p>
  </div>;
}
