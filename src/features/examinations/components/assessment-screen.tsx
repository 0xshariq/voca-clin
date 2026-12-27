import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { PageHeading } from "@/components/vocaclin/page-heading";
import { LearnerLearningShell } from "@/features/learning/components/learner-learning-shell";
import {
  BankEditor,
  EditQuestion,
  QuestionEditor,
} from "@/features/question-bank/components/question-editor";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { assessmentQueries } from "@/server/application/workflows/assessment-queries";
import { ExamError } from "@/server/modules/examinations";
import { Builder } from "./examination-builder";
import { Player, Start } from "./examination-player";

const base = "/learn/assessments";
const bankPath = "/learn/question-banks";
type Screen =
  | "banks"
  | "bank"
  | "create"
  | "edit"
  | "list"
  | "details"
  | "attempt"
  | "history";
export async function AssessmentScreen({
  screen,
  id,
  attempt,
}: {
  screen: Screen;
  id?: string;
  attempt?: string;
}) {
  await connection();
  const learner = await getCurrentLearner();
  if (!learner)
    redirect(
      "/sign-in?redirect_url=" +
        encodeURIComponent(screen.startsWith("bank") ? bankPath : base),
    );
  const user = learner.actor.userId;
  const queries = await assessmentQueries(user);
  const isBank = screen.startsWith("bank");
  function frame(title: string, body: ReactNode) {
    return (
      <LearnerLearningShell activePath={isBank ? bankPath : base}>
        <div className="mx-auto grid max-w-4xl min-w-0 gap-5 wrap-anywhere">
          <a
            href={isBank ? bankPath : base}
            className="text-sm font-semibold text-brand-teal"
          >
            {isBank ? "Question banks" : "Assessments"}
          </a>
          <PageHeading title={title} className="mb-0" />
          {body}
        </div>
      </LearnerLearningShell>
    );
  }
  if (isBank) {
    const list = await queries.listBanks();
    if (screen === "banks")
      return frame(
        "Private question banks",
        <>
          <Card>
            <CardContent>
              <BankEditor />
            </CardContent>
          </Card>
          {!list.length && (
            <p>Create your first bank to start writing questions.</p>
          )}
          {list.map((b) => (
            <a
              href={`${bankPath}/${b.id}`}
              className="rounded-xl border bg-card p-5 font-semibold"
              key={b.id}
            >
              {b.title}
            </a>
          ))}
        </>,
      );
    const bank = list.find((b) => b.id === id);
    if (!bank) notFound();
    const questions = await queries.questions(bank.id);
    return frame(
      bank.title,
      <>
        <BankEditor
          bank={{ id: bank.id, title: bank.title, revision: bank.revision }}
        />
        <QuestionEditor bankId={bank.id} />
        <h2 className="text-xl font-bold">Questions ({questions.length})</h2>
        {questions.map((q) => (
          <Card key={q.id}>
            <CardContent className="grid gap-3">
              <p>{q.content.prompt}</p>
              <p className="text-sm">
                Version {q.revision} ·{" "}
                {q.content.fields.type.replaceAll("_", " ")}
              </p>
              {q.retired ? (
                "Retired"
              ) : (
                <EditQuestion id={q.id} bankId={bank.id} />
              )}
            </CardContent>
          </Card>
        ))}
        <a href={`${base}/create`} className={buttonVariants()}>
          Build an assessment
        </a>
      </>,
    );
  }
  if (screen === "create" || screen === "edit") {
    const existing = id
      ? (await queries.owned()).find((e) => e.id === id && !e.retired)
      : undefined;
    if (id && !existing) notFound();
    const list = await queries.listBanks();
    const questions = (await queries.questions())
      .filter((q) => !q.retired)
      .map((q) => ({
        id: q.id,
        version: q.version,
        prompt: q.content.prompt,
        bank: list.find((b) => b.id === q.bankId)?.title ?? "",
      }));
    return frame(
      existing ? "Edit private assessment" : "Create private assessment",
      <Builder
        existing={
          existing && {
            id: existing.id,
            revision: existing.revision,
            draft: existing.draft,
          }
        }
        questions={questions}
      />,
    );
  }
  await queries.reconcile(id);
  if (screen === "list") {
    const { links, history } = await queries.catalog();
    return frame(
      "Assessments",
      <>
        <div className="grid gap-4 rounded-2xl bg-ink p-6 text-white">
          <h2 className="text-xl font-semibold">Build your own assessment</h2>
          <p>
            Use questions from your private banks. Personal attempts do not
            provide an independent qualification.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              className={buttonVariants({ className: "bg-amber text-ink" })}
              href={`${base}/create`}
            >
              Create assessment
            </a>
            <a className="underline" href={bankPath}>
              Manage question banks
            </a>
          </div>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[2fr_1fr]">
          <Card>
            <CardContent>
              <h2 className="font-bold">Your assessments</h2>
              {!links.length && (
                <p className="py-4">No assessments are available yet.</p>
              )}
              {links.map((e) => (
                <a
                  href={`${base}/${e.id}`}
                  key={e.id}
                  className="flex flex-wrap justify-between gap-2 border-b py-4"
                >
                  <strong>{e.title}</strong>
                  <span className="text-sm text-brand-teal">{e.status}</span>
                </a>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <h2 className="font-bold">Before you begin</h2>
              <p className="mt-3 text-sm">
                Check your connection. Timers keep running if you leave. Wait
                for “Saved” before switching devices.
              </p>
            </CardContent>
          </Card>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Attempt history</h2>
          <a
            className="text-sm font-semibold text-brand-teal underline-offset-4 hover:underline"
            href="/learn/results"
          >
            View my results
          </a>
        </div>
        {!history.length && <p>No attempts yet.</p>}
        {history.map((a) => (
          <div key={a.id} className="rounded-xl border bg-card p-4">
            {a.restricted ? (
              <p>Attempt details unavailable</p>
            ) : a.status === "frozen" ? (
              <p>Access ended · attempt frozen without submission</p>
            ) : (
              <a
                className="underline"
                href={
                  a.status === "active"
                    ? `${base}/${a.examId}/attempts/${a.id}`
                    : `${base}/results/${a.id}`
                }
              >
                {a.title} · {a.status} · {new Date(a.started).toUTCString()}
              </a>
            )}
          </div>
        ))}
      </>,
    );
  }
  if (!id) notFound();
  try {
    if (attempt) {
      const a = await queries.view(id, attempt);
      if (screen === "attempt" && a.status === "active")
        return frame(a.title, <Player initial={a} />);
      if (a.status === "active") redirect(`${base}/${id}/attempts/${a.id}`);
      return frame(
        a.title,
        <Card>
          <CardContent className="grid gap-3">
            <h2 className="font-bold">
              {a.status === "expired"
                ? "Time expired · saved answers submitted"
                : "Submission received"}
            </h2>
            <p>Started {new Date(a.started).toUTCString()}</p>
            <p>
              Submitted {a.submitted && new Date(a.submitted).toUTCString()}
            </p>
            <p>
              {a.state.answers.filter((v) => v.some((x) => x.trim())).length} of{" "}
              {a.items.length} questions with saved responses
            </p>
            {a.settings.evaluationIntent === "self_practice" && (
              <p>Non-evaluated self-practice</p>
            )}
            <a className="underline" href={`${base}/results/${a.id}`}>
              View assessment result
            </a>
            <a className="underline" href={base}>
              Back to assessments
            </a>
          </CardContent>
        </Card>,
      );
    }
    const { personal, retired, pending, activated, d, limit, exhausted } =
      await queries.details(id);
    return frame(
      d.title,
      <Card>
        <CardContent className="grid gap-4">
          <p>{d.description}</p>
          <h2 className="font-bold">Instructions</h2>
          <p className="whitespace-pre-wrap">{d.instructions}</p>
          <p>
            {d.settings.durationMinutes
              ? `${d.settings.durationMinutes} minutes`
              : "Untimed"}{" "}
            · {limit === null ? "Unlimited attempts" : `${limit} attempt limit`}
          </p>
          {d.settings.evaluationIntent && (
            <p>
              {d.settings.evaluationIntent === "self_practice"
                ? "Non-evaluated self-practice"
                : "Evaluated intent · no marking yet"}
            </p>
          )}
          {!d.settings.backward && (
            <p>You cannot return to previous questions.</p>
          )}
          {pending || (!retired && activated && !exhausted) ? (
            <Start id={id} request={crypto.randomUUID()} resume={pending} />
          ) : (
            <p>
              {retired
                ? "Retired"
                : exhausted
                  ? "No attempts remain."
                  : "Activate the draft to begin."}
            </p>
          )}
          {personal && !retired && (
            <a className="underline" href={`${base}/${id}/edit`}>
              Edit private assessment
            </a>
          )}
        </CardContent>
      </Card>,
    );
  } catch (error) {
    if (error instanceof ExamError) notFound();
    throw error;
  }
}
