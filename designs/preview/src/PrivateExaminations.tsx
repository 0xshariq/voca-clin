import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Heading, Input, Link, TextArea, panel } from "./design-system";

export const privateExamViews = [
  { id: "private-exams", name: "Personal-private Examination List" },
  { id: "exam-builder", name: "Examination Builder" },
  { id: "question-bank", name: "Private Question Bank" },
] as const;
export type PrivateExamView = typeof privateExamViews[number]["id"];
type Question = { id: string; title: string; prompt: string; revision: number };
type Draft = { id: string; title: string; instructions: string; questions: Question[] };
type Authoring = { drafts: Draft[]; bank: Question[]; editingDraft: Draft };
type Destination = PrivateExamView | "assessment";
const blankDraft = (): Draft => ({ id: "", title: "", instructions: "", questions: [] });
const count = (total: number, noun: string) => `${total} ${noun}${total === 1 ? "" : "s"}`;
const sampleQuestions: Question[] = [
  { id: "sample-reception", title: "Reception directions", prompt: "Write a short message explaining where a visitor should return after completing a form.", revision: 1 },
  { id: "sample-handover", title: "Shift handover note", prompt: "Write a note to let your colleague know that a visitor left a book at reception and plans to collect it later.", revision: 1 },
];

export const initialAuthoring = (): Authoring => {
  const sample = { id: "sample-draft", title: "Ward communication rehearsal", instructions: "Use short, clear sentences. Work only with the fictional details in each prompt.", questions: [sampleQuestions[0]] };
  return { drafts: [sample], bank: sampleQuestions, editingDraft: sample };
};
const card = `${panel} min-w-0 p-5 @min-[64rem]:p-6`;
const label = "grid gap-1.5 font-semibold";
const buttons = "grid gap-2 @min-[64rem]:flex @min-[64rem]:flex-wrap";
const grid = "grid min-w-0 items-start gap-4 @min-[64rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";
const chip = "inline-flex w-fit rounded-full bg-soft-teal px-3 py-1 text-xs font-semibold text-ink";

export default function PrivateExaminations({ view, data, update, go }: {
  view: PrivateExamView; data: Authoring; update: (change: (previous: Authoring) => Authoring) => void; go: (view: Destination) => void;
}) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [questionEditor, setQuestionEditor] = useState<Pick<Question, "id" | "title" | "prompt"> | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const editorTitle = useRef<HTMLInputElement>(null);
  const bankHeading = useRef<HTMLSpanElement>(null);
  const draft = data.editingDraft;
  const term = query.trim().toLocaleLowerCase();
  const matchingDrafts = data.drafts.filter(({ title }) => title.toLocaleLowerCase().includes(term));
  const matchingQuestions = data.bank.filter(({ title, prompt }) => `${title} ${prompt}`.toLocaleLowerCase().includes(term));
  const hasChanges = !data.drafts.some((item) => item.id === draft.id && item.title === draft.title && item.instructions === draft.instructions && item.questions === draft.questions);

  useEffect(() => { if (questionEditor?.id !== undefined) editorTitle.current?.focus(); }, [questionEditor?.id]);

  function openDraft(next: Draft) {
    update((current) => ({ ...current, editingDraft: next }));
    go("exam-builder");
  }
  function changeDraft(changes: Partial<Draft>) {
    update((current) => ({ ...current, editingDraft: { ...current.editingDraft, ...changes } }));
    setMessage("");
  }
  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim()) { setMessage("Enter an examination title before saving."); return; }
    const saved = { ...draft, id: draft.id || crypto.randomUUID(), title: draft.title.trim(), instructions: draft.instructions.trim() };
    update((current) => ({ ...current, editingDraft: saved, drafts: saved.id === draft.id ? current.drafts.map((item) => item.id === saved.id ? saved : item) : [saved, ...current.drafts] }));
    setMessage("Draft saved in this open canvas.");
  }
  function selectQuestion(question: Question) {
    const existing = draft.questions.find(({ id }) => id === question.id);
    if (existing?.revision === question.revision) return;
    changeDraft({ questions: existing ? draft.questions.map((item) => item.id === question.id ? question : item) : [...draft.questions, question] });
    setMessage(existing ? `Updated to version ${question.revision}: ${question.title}.` : `Added ${question.title}. Save the draft to keep this selection in your draft list.`);
  }
  function closeEditor() {
    setQuestionEditor(null);
    bankHeading.current?.focus();
  }
  function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!questionEditor) return;
    const title = questionEditor.title.trim(), prompt = questionEditor.prompt.trim();
    if (!title || !prompt) { setMessage("Enter both a question title and a prompt."); return; }
    const id = questionEditor.id || crypto.randomUUID();
    update((current) => {
      const previous = current.bank.find((item) => item.id === id);
      const updated = { id, title, prompt, revision: (previous?.revision ?? 0) + 1 };
      return { ...current, bank: previous ? current.bank.map((item) => item.id === id ? updated : item) : [updated, ...current.bank] };
    });
    setMessage(questionEditor.id ? "New question version saved. Existing draft selections did not change." : "Question added to your sample bank.");
    closeEditor();
  }
  const top = <nav aria-label="Personal examination location" className="flex flex-wrap items-center gap-x-2 text-muted">
    <Link className="font-semibold text-brand" href="#assessment" onClick={(event) => { event.preventDefault(); go("assessment"); }}>Assessment</Link>
    <span aria-hidden="true">›</span>
    {view !== "private-exams" && <><Link className="font-semibold text-brand" href="#private-exams" onClick={(event) => { event.preventDefault(); go("private-exams"); }}>Personal examinations</Link><span aria-hidden="true">›</span></>}
    <span aria-current="page" className="font-semibold text-ink">{view === "private-exams" ? "Personal examinations" : view === "exam-builder" ? "Builder" : "Question bank"}</span>
  </nav>;
  const notice = <p className="rounded-action bg-soft-teal p-4 leading-relaxed text-ink">Sample authoring only. Drafts and questions stay in this open canvas and are lost on reload. Nothing is published or shared. Don’t enter personal or patient information.</p>;

  if (view === "private-exams") return <>{top}
    <header className="grid gap-4 rounded-panel bg-ink p-5 text-white @min-[64rem]:grid-cols-[minmax(0,1fr)_auto] @min-[64rem]:items-center @min-[64rem]:p-8">
      <div><span className={chip}>Personal · private</span><Heading level={1} className="mt-3">Personal examinations</Heading><p className="mt-2 text-soft-teal">Build your own drafts separately from platform and institution assessments.</p></div>
      <Button tone="amber" onClick={() => openDraft(blankDraft())}>New examination</Button>
    </header>
    <div className={grid}>
      <section className={`${card} grid gap-4`}><Heading>Your drafts</Heading>
        <label className={label}>Search examinations<Input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" /></label>
        <p role="status" className="text-muted">{count(matchingDrafts.length, "draft")}</p>
        {matchingDrafts.length ? <ul className="divide-y divide-line border-t border-line">{matchingDrafts.map((item) => <li key={item.id} className="grid gap-2 py-3 @min-[64rem]:grid-cols-[minmax(0,1fr)_auto] @min-[64rem]:items-center"><div><Heading level={3} className="wrap-anywhere">{item.title}</Heading><p className="mt-1 text-muted">Draft · {count(item.questions.length, "question")}</p></div><Button tone="secondary" aria-label={`Edit draft: ${item.title}`} onClick={() => openDraft(draft.id === item.id ? draft : item)}>Edit draft</Button></li>)}</ul> : <div className="rounded-action border border-dashed border-line p-4"><p className="text-muted">No drafts match this search.</p><Button tone="quiet" onClick={() => { setQuery(""); search.current?.focus(); }}>Clear search</Button></div>}
      </section>
      <section className={`${card} grid gap-3`}><Heading>Private Question Bank</Heading><p className="text-muted">Write and reuse your own questions across personal examination drafts.</p><Button tone="secondary" className="w-fit" onClick={() => go("question-bank")}>Open question bank</Button></section>
    </div>{notice}
  </>;

  if (view === "exam-builder") return <>{top}
    <header><span className={chip}>Personal · private draft</span><Heading level={1} className="mt-3">Examination Builder</Heading><p className="mt-2 text-muted">Add instructions and choose question versions. This preview does not set timing, publish an examination, or start an attempt.</p></header>
    <div className={grid}>
      <form className={`${card} grid gap-4`} onSubmit={saveDraft}>
        <Heading>Draft details</Heading>
        <label className={label}>Examination title<Input required value={draft.title} onChange={(event) => changeDraft({ title: event.target.value })} /></label>
        <label className={label}>Instructions <span className="font-normal text-muted">Optional</span><TextArea value={draft.instructions} onChange={(event) => changeDraft({ instructions: event.target.value })} /></label>
        <section className="grid gap-2" aria-label="Selected question versions"><Heading level={3}>Selected questions</Heading>
          {draft.questions.length ? <ol className="divide-y divide-line border-t border-line">{draft.questions.map((item, position) => <li key={item.id} className="grid gap-2 py-3 @min-[64rem]:grid-cols-[minmax(0,1fr)_auto] @min-[64rem]:items-center"><div><p className="wrap-anywhere font-semibold">{position + 1}. {item.title}</p><p className="mt-1 text-muted">Version {item.revision} · Written response</p></div><Button tone="secondary" aria-label={`Remove ${item.title}`} onClick={() => { changeDraft({ questions: draft.questions.filter(({ id }) => id !== item.id) }); setMessage(`Removed ${item.title} from this draft.`); }}>Remove</Button></li>)}</ol> : <p className="rounded-action border border-dashed border-line p-4 text-muted">No questions selected. Add one from your bank.</p>}
        </section>
        <div className={buttons}><Button type="submit">Save private draft</Button><Button tone="secondary" onClick={() => go("private-exams")}>Back to examinations</Button></div>
        <p role="status" className="text-muted">{message || (hasChanges ? "Unsaved changes in the builder." : "Draft saved in this open canvas.")}</p>
      </form>
      <section className={`${card} grid gap-3`}><Heading>Add from your bank</Heading><p className="text-muted">A draft keeps its selected version until you choose to update it.</p>
        <ul className="divide-y divide-line border-t border-line">{data.bank.map((item) => {
          const selected = draft.questions.find(({ id }) => id === item.id);
          return <li key={item.id} className="grid gap-2 py-3"><p className="wrap-anywhere font-semibold">{item.title}</p><p className="text-muted">Version {item.revision}</p>{selected?.revision === item.revision ? <span className={chip}>Added</span> : <Button tone="secondary" className="w-fit" aria-label={`${selected ? "Update" : "Add"} ${item.title}`} onClick={() => selectQuestion(item)}>{selected ? `Use version ${item.revision}` : "Add question"}</Button>}</li>;
        })}</ul>
        <Button tone="quiet" className="w-fit px-0 underline" onClick={() => go("question-bank")}>Manage question bank</Button>
      </section>
    </div>{notice}
  </>;

  return <>{top}
    <header><span className={chip}>Personal · private</span><Heading level={1} className="mt-3">Private Question Bank</Heading><p className="mt-2 text-muted">Create reusable written-response questions for personal examination drafts.</p></header>
    <div className={grid}>
      <section className={`${card} grid gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3"><Heading><span ref={bankHeading} tabIndex={-1}>Your questions</span></Heading><Button onClick={() => { setMessage(""); setQuestionEditor({ id: "", title: "", prompt: "" }); }}>New question</Button></div>
        <label className={label}>Search questions<Input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search titles or prompts" /></label>
        <p role="status" className="text-muted">{count(matchingQuestions.length, "question")}</p>
        {matchingQuestions.length ? <ul className="grid gap-3">{matchingQuestions.map((item) => <li className="grid gap-2 rounded-action border border-line bg-canvas p-4" key={item.id}><span className={chip}>Version {item.revision}</span><Heading level={3} className="wrap-anywhere">{item.title}</Heading><p className="wrap-anywhere text-muted">{item.prompt}</p><Button tone="secondary" className="w-fit" aria-label={`Edit question: ${item.title}`} onClick={() => { setMessage(""); setQuestionEditor(item); }}>Edit question</Button></li>)}</ul> : <div className="rounded-action border border-dashed border-line p-4"><p className="text-muted">No questions match this search.</p><Button tone="quiet" onClick={() => { setQuery(""); search.current?.focus(); }}>Clear search</Button></div>}
      </section>
      <div className="grid min-w-0 gap-4">
        {questionEditor ? <form className={`${card} grid gap-4`} onSubmit={saveQuestion}>
          <Heading>{questionEditor.id ? "Edit question" : "New question"}</Heading>
          <label className={label}>Question title<Input ref={editorTitle} required value={questionEditor.title} onChange={(event) => setQuestionEditor({ ...questionEditor, title: event.target.value })} /></label>
          <label className={label}>Written-response prompt<TextArea required value={questionEditor.prompt} onChange={(event) => setQuestionEditor({ ...questionEditor, prompt: event.target.value })} /></label>
          <div className={buttons}><Button type="submit">{questionEditor.id ? "Save new version" : "Save question"}</Button><Button tone="secondary" onClick={() => { setMessage(""); closeEditor(); }}>Cancel</Button></div>
        </form> : <section className={`${card} grid gap-3`}><Heading>Question versions</Heading><p className="text-muted">Editing a question creates a new version. Drafts keep the version they already selected.</p><Button tone="secondary" className="w-fit" onClick={() => go("exam-builder")}>Go to examination builder</Button></section>}
        <p role="status" className="text-muted">{message}</p>
      </div>
    </div>{notice}
  </>;
}
