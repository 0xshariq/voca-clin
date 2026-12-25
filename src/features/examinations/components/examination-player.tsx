"use client";
import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { Input } from "@/components/vocaclin/input";
import { Textarea } from "@/components/vocaclin/textarea";
import { assessmentAction } from "@/server/actions/examinations/assessment";
import type {
  Delivery,
  Item,
} from "@/shared/contracts/examinations/examination";
import { Toggle, useCommand } from "./controls";
export function Start({
  id,
  resume,
  request,
}: {
  id: string;
  resume: boolean;
  request: string;
}) {
  const { send, busy, message } = useCommand();
  return (
    <div>
      {message}
      <Button
        size="lg"
        disabled={busy}
        onClick={() =>
          send(
            { op: "start", id, request },
            (attempt) => `/learn/assessments/${id}/attempts/${attempt}`,
          )
        }
      >
        {resume ? "Resume attempt" : "Start attempt"}
      </Button>
    </div>
  );
}
function Answer({
  item,
  value,
  set,
}: {
  item: Item;
  value: string[];
  set: (value: string[]) => void;
}) {
  const f = item.question.content.fields;
  function put(i: number, v: string) {
    const next = [...value];
    while (next.length <= i) next.push("");
    next[i] = v;
    set(next);
  }
  switch (f.type) {
    case "single_choice":
    case "true_false": {
      const choices =
        f.type === "true_false"
          ? [
              { id: "true", label: "True" },
              { id: "false", label: "False" },
            ]
          : item.optionOrder.map((i) => f.options[i]);
      return (
        <RadioGroup
          aria-label="Choose one"
          value={value[0] ?? ""}
          onValueChange={(v) => set([String(v)])}
        >
          {choices.map((c) => (
            <Label key={c.id} className="flex gap-3 rounded-lg border p-4">
              <RadioGroupItem value={c.id} />
              {c.label}
            </Label>
          ))}
        </RadioGroup>
      );
    }
    case "multiple_choice":
      return item.optionOrder.map((i) => {
        const c = f.options[i];
        return (
          <Toggle
            key={c.id}
            label={c.label}
            value={value.includes(c.id)}
            set={(on) =>
              set(on ? [...value, c.id] : value.filter((x) => x !== c.id))
            }
          />
        );
      });
    case "fill_in_the_blank":
      return f.blanks.map((b, i) => (
        <Label key={b.id}>
          {b.label}
          <Input
            value={value[i] ?? ""}
            onChange={(e) => put(i, e.target.value)}
          />
        </Label>
      ));
    case "ordering":
    case "matching": {
      const choices =
        f.type === "ordering"
          ? f.items
          : item.optionOrder.map((i) => f.right[i]);
      return choices.map((row, i) => (
        <fieldset key={row.id} className="flex flex-wrap gap-2">
          <legend className="mb-2 font-semibold">
            {f.type === "ordering" ? `Position ${i + 1}` : f.left[i].label}
          </legend>
          {choices.map((c) => (
            <Button
              key={c.id}
              className="h-auto whitespace-normal"
              variant={value[i] === c.id ? "default" : "outline"}
              aria-pressed={value[i] === c.id}
              disabled={value[i] !== c.id && value.includes(c.id)}
              onClick={() => put(i, value[i] === c.id ? "" : c.id)}
            >
              {c.label}
            </Button>
          ))}
        </fieldset>
      ));
    }
    case "short_answer":
    case "extended_response":
      return (
        <Label className="grid gap-2">
          Your response
          <Textarea
            rows={f.type === "short_answer" ? 2 : 8}
            maxLength={20000}
            value={value[0] ?? ""}
            onChange={(e) => set([e.target.value])}
          />
        </Label>
      );
    case "spoken_response":
      return <p>Recording unavailable.</p>;
  }
}
export function Player({ initial }: { initial: Delivery }) {
  const [a, setAttempt] = useState(initial);
  const [answer, setAnswer] = useState(
    initial.state.answers[initial.state.position],
  );
  const [flag, setFlag] = useState(initial.state.flags[initial.state.position]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [offline, setOffline] = useState(false);
  const [review, setReview] = useState(false);
  const [remaining, setRemaining] = useState(
    initial.deadline === null
      ? null
      : Math.max(0, initial.deadline - initial.serverNow),
  );
  const lock = useRef(false);
  const [transitioning, setTransitioning] = useState(false);
  const retry = useRef<{
    change: {
      revision: number;
      answer: string[];
      flag: boolean;
      next: number;
      submit: boolean;
      mutation: string;
    };
    showReview: boolean;
    moving: boolean;
  } | null>(null);
  const pos = a.state.position,
    item = a.items[pos],
    s = a.settings;
  const dirty = answer !== a.state.answers[pos] || flag !== a.state.flags[pos];
  const end = pos === a.items.length - 1;
  useEffect(() => {
    const sync = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine && !retry.current) setError("");
    };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    if (a.deadline === null || a.status !== "active") return;
    const origin = Date.now(),
      duration = a.deadline - a.serverNow;
    const timer = setInterval(
      () => setRemaining(Math.max(0, duration - (Date.now() - origin))),
      500,
    );
    return () => clearInterval(timer);
  }, [a.deadline, a.serverNow, a.status]);
  useEffect(() => {
    if (remaining === 0 && !offline && a.status === "active") {
      const t = setTimeout(() => window.location.reload(), 900);
      return () => clearTimeout(t);
    }
  }, [remaining, offline, a.status]);
  useEffect(() => {
    if (!dirty || remaining === 0) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, remaining]);
  async function save(next = pos, submit = false, showReview = false) {
    if (lock.current || offline || remaining === 0) return;
    lock.current = true;
    setBusy(true);
    const moving = next !== pos || showReview || submit || review;
    setTransitioning(moving || !!retry.current?.moving);
    setError("");
    try {
      let revision = a.revision;
      // Replay an uncertain write verbatim before issuing a command against its successor.
      for (;;) {
        const pending = retry.current ?? {
          change: {
            revision,
            answer,
            flag,
            next,
            submit,
            mutation: crypto.randomUUID(),
          },
          showReview,
          moving,
        };
        retry.current = pending;
        const r = await assessmentAction({
          op: "change",
          id: a.examId,
          attempt: a.id,
          change: pending.change,
        });
        if (!("delivery" in r) || !r.delivery) {
          if (!("uncertain" in r && r.uncertain)) retry.current = null;
          setError(("error" in r && r.error) || "Unable to save. Retry.");
          return;
        }
        retry.current = null;
        const updated = r.delivery;
        setAttempt(updated);
        if (
          !pending.moving &&
          updated.status === "active" &&
          (moving ||
            pending.change.answer !== answer ||
            pending.change.flag !== flag)
        ) {
          revision = updated.revision;
          continue;
        }
        setReview(pending.showReview);
        // Keep any edits made while a background acknowledgement was in flight.
        setAnswer((current) =>
          pending.moving || current === answer
            ? updated.state.answers[updated.state.position]
            : current,
        );
        setFlag((current) =>
          pending.moving || current === flag
            ? updated.state.flags[updated.state.position]
            : current,
        );
        return;
      }
    } catch {
      setError("Save not confirmed. Check your connection and retry.");
    } finally {
      lock.current = false;
      setTransitioning(retry.current?.moving ?? false);
      setBusy(false);
    }
  }
  const autoSave = useRef(save);
  useEffect(() => {
    autoSave.current = save;
  });
  useEffect(() => {
    if (
      (answer === a.state.answers[pos] && flag === a.state.flags[pos]) ||
      busy ||
      error ||
      offline ||
      a.status !== "active"
    )
      return;
    const timer = setTimeout(() => void autoSave.current(), 650);
    return () => clearTimeout(timer);
  }, [a.state, pos, busy, error, offline, a.status, answer, flag]);
  if (a.status !== "active")
    return (
      <div className="grid gap-3">
        <h2 className="text-xl font-bold">
          {a.status === "expired"
            ? "Time expired. Saved answers submitted."
            : "Submission received"}
        </h2>
        <a
          className="underline"
          href={`/learn/assessments/${a.examId}/history/${a.id}`}
        >
          View attempt history
        </a>
      </div>
    );
  const seconds = Math.ceil((remaining ?? 0) / 1000);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap justify-between gap-3 rounded-xl bg-ink p-5 text-white">
        <span>
          Question {pos + 1} of {a.items.length}
        </span>
        <span>
          {remaining === null
            ? "Untimed"
            : Math.floor(seconds / 60) +
              ":" +
              String(seconds % 60).padStart(2, "0") +
              " remaining"}
        </span>
      </div>
      {s.evaluationIntent === "self_practice" && (
        <p>Non-evaluated self-practice</p>
      )}
      {remaining !== null && remaining <= 60000 && (
        <p role="alert">
          {remaining
            ? "Less than a minute remains. Only saved answers will be submitted."
            : "Time is up. Checking submission…"}
        </p>
      )}
      <output>
        {offline
          ? "Offline. Unsaved changes are at risk. The timer continues."
          : busy
            ? "Saving…"
            : dirty
              ? "Unsaved changes"
              : "Saved"}
      </output>
      {error && (
        <div role="alert">
          {error}{" "}
          <Button variant="outline" onClick={() => save()}>
            Retry save
          </Button>{" "}
          <a className="underline" href={window.location.pathname}>
            Reload saved state
          </a>
        </div>
      )}
      <fieldset
        disabled={transitioning || remaining === 0}
        className="grid min-w-0 gap-4"
      >
        {review ? (
          <Card>
            <CardContent className="grid gap-3">
              <h2 className="text-xl font-bold">Review your attempt</h2>
              {a.items.map((q, i) => (
                <Button
                  key={q.question.id}
                  variant="outline"
                  disabled={!s.backward && i !== pos}
                  onClick={() => save(i)}
                >
                  Question {i + 1} ·{" "}
                  {a.state.answers[i].some((x) => x.trim())
                    ? "Response saved"
                    : "Unanswered"}{" "}
                  {a.state.flags[i] ? "· Flagged" : ""}
                </Button>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="grid gap-4">
              <h2 className="font-semibold">{item.sectionTitle}</h2>
              <p className="whitespace-pre-wrap">{item.instructions}</p>
              {item.material && "text" in item.material && (
                <div className="whitespace-pre-wrap rounded-xl bg-soft-teal p-5">
                  {item.material.text}
                </div>
              )}
              <h3 className="whitespace-pre-wrap text-lg font-bold">
                {item.question.content.prompt}
              </h3>
              <Answer
                key={item.question.id}
                item={item}
                value={answer}
                set={setAnswer}
              />
              <Button variant="ghost" onClick={() => setAnswer([])}>
                Clear answer
              </Button>
              {s.flagging && (
                <Toggle label="Flag for review" value={flag} set={setFlag} />
              )}
            </CardContent>
          </Card>
        )}
        <fieldset disabled={busy || offline} className="flex flex-wrap gap-3">
          {!review && s.backward && pos > 0 && (
            <Button variant="outline" onClick={() => save(pos - 1)}>
              Previous
            </Button>
          )}
          {!review && !end && (
            <Button onClick={() => save(pos + 1)}>Save and continue</Button>
          )}
          {end && !review && s.review && (
            <Button onClick={() => save(pos, false, true)}>
              Review answers
            </Button>
          )}
          {(review || (end && !s.review)) && (
            <Button
              onClick={() => {
                if (
                  confirm("Submit this attempt? Responses will become final.")
                )
                  void save(pos, true);
              }}
            >
              Submit attempt
            </Button>
          )}
        </fieldset>
      </fieldset>
    </div>
  );
}
