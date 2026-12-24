import { useEffect, useRef, useState } from "react";
import { Button, Heading, Input, Link, TextArea, panel } from "./design-system";

export const examViews = [
  { id: "exam-detail", name: "Examination Detail" },
  { id: "exam-attempt", name: "Attempt Player" },
  { id: "exam-review", name: "Review & Submit" },
] as const;
export type ExamView = typeof examViews[number]["id"];
export const examTitle = "Writing mini-assessment";

const questions = [
  { id: "plain-language", title: "Write a plain-language message", stimulus: "A colleague asks a visitor to return to reception after completing a form.", prompt: "Write one sentence explaining what the visitor should do next." },
  { id: "subject-line", title: "Choose an email subject line", stimulus: "You’re sending a colleague a message to confirm a room for a team meeting.", prompt: "Select the subject line you would use.", options: ["Quick update", "Confirming the room for our team meeting", "A message about tomorrow"] },
  { id: "handover-note", title: "Write a short handover note", stimulus: "A visitor left a borrowed book at reception and plans to collect it later.", prompt: "Write a short note to let your colleague know what happened. Use only the information given." },
] as const;
type QuestionId = typeof questions[number]["id"];
export type SampleAttempt = { index: number; answers: Partial<Record<QuestionId, string>>; status: "draft" | "submitted" };
export const blankAttempt = (): SampleAttempt => ({ index: 0, answers: {}, status: "draft" });

type JourneyView = ExamView | "assessment";
type Props = {
  view: ExamView;
  attempt: SampleAttempt | null;
  update: (change: (previous: SampleAttempt | null) => SampleAttempt | null) => void;
  go: (view: JourneyView) => void;
};
const surface = `${panel} min-w-0 p-5 @min-[64rem]:p-6`;
const actions = "grid gap-2 @min-[64rem]:flex @min-[64rem]:flex-wrap";

export default function ExaminationPreview({ view, attempt, update, go }: Props) {
  const [confirming, setConfirming] = useState(false);
  const heading = useRef<HTMLSpanElement>(null);
  const focusQuestion = useRef(false);
  const index = attempt?.index ?? 0;
  const question = questions[index];
  const answered = questions.filter(({ id }) => Boolean(attempt?.answers[id]?.trim())).length;
  const remaining = questions.length - answered;
  const submitted = attempt?.status === "submitted";
  useEffect(() => {
    if (focusQuestion.current) {
      heading.current?.focus();
      focusQuestion.current = false;
    }
  }, [index]);

  function openQuestion(next: number) {
    update((current) => current?.status === "draft" ? { ...current, index: next } : current);
    if (view === "exam-attempt") {
      if (next === index) heading.current?.focus();
      else focusQuestion.current = true;
    }
    else go("exam-attempt");
  }

  function answer(value: string) {
    update((current) => current?.status === "draft" ? { ...current, answers: { ...current.answers, [question.id]: value } } : current);
  }

  const stage = view === "exam-detail" ? "Examination detail" : view === "exam-attempt" ? "Attempt player" : "Review & submit";
  const top = <nav aria-label="Examination location" className="flex flex-wrap items-center gap-x-2 text-muted">
    <Link className="font-semibold text-brand" href="#assessment" onClick={(event) => { event.preventDefault(); go("assessment"); }}>Assessment</Link><span aria-hidden="true">›</span><span aria-current="page" className="font-semibold text-ink">{stage}</span>
  </nav>;
  const notice = <p className="rounded-action bg-soft-teal p-4 leading-relaxed text-ink">Sample only. Nothing is sent or scored. Responses stay in this open canvas and are lost on reload. Don’t enter personal or patient information.</p>;

  if (view === "exam-detail") return <>
    {top}
    <header className="rounded-panel bg-ink p-5 text-white @min-[64rem]:p-8">
      <span className="inline-flex rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold text-ink">{submitted ? "Submitted in preview" : attempt ? "Sample attempt in progress" : "Sample examination"}</span>
      <Heading level={1} className="mt-3">{examTitle}</Heading>
      <p className="mt-2 max-w-prose text-soft-teal">VocaClin · Platform assessment</p>
    </header>
    <div className="grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${surface} grid gap-4`}>
        <Heading>Before you begin</Heading>
        <p className="leading-relaxed text-muted">Read short healthcare communication scenarios and respond in writing or choose an option. You can move between questions and review your responses before confirming submission.</p>
        <div className={actions}>
          <Button onClick={() => {
            if (submitted) { go("exam-review"); return; }
            update((current) => current ?? blankAttempt());
            go("exam-attempt");
          }}>{submitted ? "View submission status" : attempt ? "Resume sample attempt" : "Start sample attempt"}</Button>
        </div>
      </section>
      <section className={surface}>
        <Heading>Sample format</Heading>
        <dl className="mt-3 grid gap-3">
          <div><dt className="font-semibold">Questions</dt><dd className="text-muted">{questions.length} text-only questions</dd></div>
          <div><dt className="font-semibold">Timing</dt><dd className="text-muted">Untimed in this preview</dd></div>
          <div><dt className="font-semibold">Equipment</dt><dd className="text-muted">No audio or microphone required</dd></div>
        </dl>
      </section>
    </div>
    {notice}
  </>;

  if (!attempt) return <>{top}<Heading level={1}>{stage}</Heading><section className={`${surface} grid gap-3`}><Heading>No sample attempt started</Heading><p className="text-muted">Open the examination instructions to start.</p><Button className="w-fit" onClick={() => go("exam-detail")}>View examination details</Button></section></>;

  if (submitted) return <>{top}
    <section className={`${surface} grid gap-4`}>
      <span className="w-fit rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold text-ink">Submitted in preview</span>
      <Heading level={1}>Sample attempt submitted</Heading>
      <p className="text-muted">{examTitle} · {answered} of {questions.length} questions answered.</p>
      <p className="max-w-prose leading-relaxed text-muted">Responses are now read-only in this preview. No real submission was sent, and no score, feedback or credential was created.</p>
      <Button className="w-fit" onClick={() => go("assessment")}>Return to assessments</Button>
    </section>
  </>;

  if (view === "exam-attempt") return <>{top}
    <header><Heading level={1}>{examTitle}</Heading><p className="mt-2 text-muted">Attempt player · Untimed sample</p></header>
    <div className="grid items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={`${surface} grid gap-4`} aria-labelledby="sample-question">
        <div><p className="font-semibold text-brand">Question {index + 1} of {questions.length}</p><Heading id="sample-question" className="mt-2"><span ref={heading} tabIndex={-1}>{question.title}</span></Heading></div>
        <p className="rounded-action bg-canvas p-4 leading-relaxed">{question.stimulus}</p>
        {"options" in question ? <fieldset className="grid gap-2"><legend className="mb-3 font-semibold">{question.prompt}</legend>{question.options.map((option) => <label key={option} className="flex min-h-11 items-start gap-3 rounded-action border border-line p-3 has-checked:border-brand has-checked:bg-soft-teal"><Input type="radio" name={question.id} checked={attempt.answers[question.id] === option} onChange={() => answer(option)} /><span>{option}</span></label>)}</fieldset> :
          <label className="grid gap-2 font-semibold">{question.prompt}<TextArea className="font-normal" value={attempt.answers[question.id] ?? ""} onChange={(event) => answer(event.target.value)} /></label>}
        <div className={actions}>
          {index > 0 && <Button tone="secondary" onClick={() => openQuestion(index - 1)}>Previous question</Button>}
          {index + 1 < questions.length ? <Button onClick={() => openQuestion(index + 1)}>Next question</Button> : <Button onClick={() => go("exam-review")}>Review responses</Button>}
        </div>
      </section>
      <aside className={`${surface} grid gap-4`} aria-label="Attempt progress">
        <div><Heading>Attempt progress</Heading><p className="mt-2 text-muted" role="status">{answered} of {questions.length} answered</p></div>
        <ol className="grid gap-2">{questions.map(({ id }, position) => <li key={id}><Button className="w-full justify-between text-left" tone={position === index ? "primary" : "secondary"} aria-current={position === index ? "step" : undefined} onClick={() => openQuestion(position)}><span>Question {position + 1}</span><span>{attempt.answers[id]?.trim() ? "Answered" : "Not answered"}</span></Button></li>)}</ol>
        {index + 1 < questions.length && <Button tone="secondary" onClick={() => go("exam-review")}>Review responses</Button>}
        <Button tone="secondary" onClick={() => go("assessment")}>Save and exit</Button>
        <p className="leading-relaxed text-muted">Responses save as you go in this open canvas. You can resume from Assessment without reloading.</p>
      </aside>
    </div>
    {notice}
  </>;

  return <>{top}
    <header><Heading level={1}>Review &amp; submit</Heading><p className="mt-2 text-muted">{examTitle} · {answered} of {questions.length} answered</p></header>
    {remaining > 0 && <p className="rounded-action bg-amber/35 p-4 font-semibold text-ink">{remaining === 1 ? "1 question is" : `${remaining} questions are`} unanswered. You can return to any question before confirming.</p>}
    <ol className={`${panel} divide-y divide-line`}>
      {questions.map(({ id, title }, position) => <li key={id} className="grid gap-3 p-4 @min-[64rem]:grid-cols-[minmax(0,1fr)_auto] @min-[64rem]:items-start @min-[64rem]:p-5">
        <div className="min-w-0"><Heading level={3}>{position + 1}. {title}</Heading><p className="mt-2 wrap-anywhere whitespace-pre-wrap text-muted">{attempt.answers[id]?.trim() || "Not answered"}</p></div>
        <Button tone="secondary" aria-label={`Edit question ${position + 1}: ${title}`} onClick={() => openQuestion(position)}>Edit response</Button>
      </li>)}
    </ol>
    <section className={`${surface} grid gap-3`}>
      <Heading>Submit your sample attempt</Heading>
      <p className="max-w-prose leading-relaxed text-muted">After confirmation, the responses in this sample will be read-only. Submission does not create a result.</p>
      {!confirming ? <div className={actions}><Button onClick={() => go("exam-attempt")} tone="secondary">Back to attempt</Button><Button id="sample-submit" onClick={() => setConfirming(true)}>Submit sample attempt</Button></div> :
        <div className="grid gap-3 rounded-action bg-soft-teal p-4" aria-label="Confirm submission">
          <p tabIndex={-1} ref={(element) => { element?.focus(); }} className="font-semibold">{remaining ? `Confirm submission with ${remaining} unanswered ${remaining === 1 ? "question" : "questions"}?` : "Confirm submission of these responses?"}</p>
          <div className={actions}>
            <Button tone="secondary" onClick={() => { setConfirming(false); requestAnimationFrame(() => document.getElementById("sample-submit")?.focus()); }}>Cancel</Button>
            <Button onClick={() => { update((current) => current?.status === "draft" ? { ...current, status: "submitted" } : current); document.getElementById("screen-main")?.focus(); }}>Confirm submission</Button>
          </div>
        </div>}
    </section>
    {notice}
  </>;
}
