"use client";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { Input } from "@/components/vocaclin/input";
import { Textarea } from "@/components/vocaclin/textarea";
import {
  EditorPending,
  PickValue,
  useCommand,
  useEditorReady,
} from "@/features/examinations/components/controls";
import { readAuthorQuestion } from "@/server/actions/examinations/assessment";
import type { PrivateKey } from "@/shared/contracts/question-bank/authoring";
import type { QuestionVersion } from "@/shared/contracts/question-bank/question";

export function BankEditor({
  bank,
  endpoint,
  base = "/learn/question-banks",
}: {
  bank?: { id: string; title: string; revision: number };
  endpoint?: string;
  base?: string;
}) {
  const { send, busy, message } = useCommand(endpoint);
  const ready = useEditorReady();
  if (!ready)
    return <EditorPending label="Preparing the question bank editor…" />;
  return (
    <form
      method="post"
      autoComplete="off"
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void send(
          {
            op: "bank",
            title: new FormData(e.currentTarget).get("title"),
            existing: bank && { id: bank.id, revision: bank.revision },
          },
          (id) =>
            base === "/admin/examinations/question-banks"
              ? `${base}?bank=${id}`
              : `${base}/${id}`,
        );
      }}
    >
      <Label className="grid gap-2">
        Bank name
        <Input
          required
          name="title"
          maxLength={240}
          defaultValue={bank?.title}
        />
      </Label>
      {message}
      <Button disabled={busy} type="submit">
        {bank ? "Rename bank" : "Create bank"}
      </Button>
    </form>
  );
}
type Author = QuestionVersion & { key: PrivateKey | null };
type Choice = { id: string; label: string };
const types = [
  "single_choice",
  "multiple_choice",
  "true_false",
  "fill_in_the_blank",
  "matching",
  "ordering",
  "short_answer",
  "extended_response",
  "spoken_response",
] as const;
export function keyText(
  key: PrivateKey | null | undefined,
  choices: Choice[],
  right: Choice[],
) {
  if (!key) return "";
  const name = (id: string) => choices.find((c) => c.id === id)?.label ?? "";
  switch (key.type) {
    case "single_choice":
      return name(key.option);
    case "multiple_choice":
      return key.options.map(name).join("\n");
    case "true_false":
      return String(key.value);
    case "matching":
      return choices
        .map((left) => {
          const pair = key.pairs.find((p) => p.left === left.id);
          return right.find((option) => option.id === pair?.right)?.label ?? "";
        })
        .join("\n");
    case "ordering":
      return key.sequence.map(name).join("\n");
    case "fill_in_the_blank":
      return choices
        .map(
          (field) =>
            key.blanks.find((b) => b.id === field.id)?.alternatives.join("|") ??
            "",
        )
        .join("\n");
    default:
      return key.reference;
  }
}
export function QuestionEditor({
  bankId,
  previous,
  endpoint,
  base = "/learn/question-banks",
}: {
  bankId: string;
  previous?: Author;
  endpoint?: string;
  base?: string;
}) {
  const { send, busy, message } = useCommand(endpoint);
  const ready = useEditorReady();
  const original = previous?.content,
    f = original?.fields;
  const [type, setType] = useState<(typeof types)[number]>(
    f?.type ?? "single_choice",
  );
  const [domain, setDomain] = useState(original?.domain ?? "general_language");
  const [difficulty, setDifficulty] = useState(
    original?.difficulty ?? "unspecified",
  );
  const choices =
    (f &&
      ("options" in f
        ? f.options
        : "items" in f
          ? f.items
          : "left" in f
            ? f.left
            : "blanks" in f
              ? f.blanks
              : [])) ||
    [];
  const right = f?.type === "matching" ? f.right : [];
  const hint = {
    single_choice: "Enter the correct option label.",
    multiple_choice: "Enter correct labels, one per line.",
    true_false: "Enter true or false.",
    matching:
      "Enter the matching right label for each left item, in left-column order.",
    ordering: "Enter all labels in the correct sequence, one per line.",
    fill_in_the_blank: "One line per blank. Separate alternatives with |.",
    short_answer: "Optional reference answer.",
    extended_response: "Optional model answer.",
    spoken_response: "Recording is unavailable.",
  }[type];
  const url = () =>
    base === "/admin/examinations/question-banks"
      ? `${base}?bank=${bankId}`
      : `${base}/${bankId}`;
  const prior = previous && { id: previous.id, version: previous.version };
  function save(data: FormData) {
    const text = (k: string) => String(data.get(k) ?? "");
    const lines = (k: string) =>
      text(k)
        .split("\n")
        .map((x) => x.trim());
    const rows = (k: string, old: Choice[]) =>
      lines(k).map((label) => ({
        label,
        id: old.find((x) => x.label === label)?.id ?? crypto.randomUUID(),
      }));
    const items = rows("items", choices),
      targets = rows("right", right);
    const refs = lines("key").map(
      (label) =>
        (type === "matching" ? targets : items).find((x) => x.label === label)
          ?.id,
    );
    const fields = {
      type,
      ...(type === "matching"
        ? { left: items, right: targets }
        : type === "ordering"
          ? { items }
          : type === "fill_in_the_blank"
            ? { blanks: items }
            : type.includes("choice")
              ? { options: items }
              : {}),
    };
    const raw = text("key");
    const key = !raw.trim()
      ? null
      : {
          type,
          ...(type === "single_choice"
            ? { option: refs.length === 1 ? refs[0] : null }
            : type === "multiple_choice"
              ? { options: refs }
              : type === "ordering"
                ? { sequence: refs }
                : type === "true_false"
                  ? {
                      value:
                        raw === "true" ? true : raw === "false" ? false : null,
                    }
                  : type === "matching"
                    ? {
                        pairs: refs.map((right, i) => ({
                          left: items[i]?.id,
                          right,
                        })),
                      }
                    : type === "fill_in_the_blank"
                      ? {
                          blanks: lines("key").map((line, i) => ({
                            id: items[i]?.id,
                            alternatives: line.split("|"),
                          })),
                        }
                      : { reference: raw }),
        };
    void send(
      {
        op: "question",
        bankId,
        previous: prior,
        retire: false,
        content: {
          content: { prompt: text("prompt"), fields, domain, difficulty },
          key,
        },
      },
      url,
    );
  }
  if (!ready) return <EditorPending label="Preparing the question editor…" />;
  return (
    <Card>
      <CardContent>
        <form
          method="post"
          autoComplete="off"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save(new FormData(e.currentTarget));
          }}
        >
          <h2 className="font-semibold">
            {previous ? "Edit question" : "New question"}
          </h2>
          <Label className="grid gap-2">
            Prompt
            <Textarea name="prompt" required defaultValue={original?.prompt} />
          </Label>
          <div className="flex flex-wrap gap-4">
            <PickValue
              label="Question type"
              value={type}
              options={types}
              onChange={setType}
            />
            <PickValue
              label="Domain"
              value={domain}
              options={["general_language", "healthcare_language"]}
              onChange={setDomain}
            />
            <PickValue
              label="Difficulty"
              value={difficulty}
              options={["unspecified", "beginner", "intermediate", "advanced"]}
              onChange={setDifficulty}
            />
          </div>
          <div key={type} className="grid gap-3">
            {[
              "single_choice",
              "multiple_choice",
              "ordering",
              "matching",
              "fill_in_the_blank",
            ].includes(type) && (
              <Label className="grid gap-2">
                {type === "matching"
                  ? "Left column"
                  : type === "fill_in_the_blank"
                    ? "Blank labels"
                    : "Items"}{" "}
                · one per line
                <Textarea
                  required
                  name="items"
                  defaultValue={choices.map((c) => c.label).join("\n")}
                />
              </Label>
            )}
            {type === "matching" && (
              <Label className="grid gap-2">
                Right column · one per line
                <Textarea
                  required
                  name="right"
                  defaultValue={right.map((c) => c.label).join("\n")}
                />
              </Label>
            )}
            {type === "spoken_response" ? (
              <p>
                Structural draft only. Recording and delivery are unavailable.
              </p>
            ) : (
              <Label className="grid gap-2">
                Private answer key · {hint}
                <Textarea
                  name="key"
                  autoComplete="off"
                  defaultValue={
                    f?.type === type
                      ? keyText(previous?.key, choices, right)
                      : ""
                  }
                />
              </Label>
            )}
          </div>
          {message}
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} type="submit">
              {previous ? "Save new version" : "Save question"}
            </Button>
            {previous && (
              <Button
                disabled={busy}
                variant="outline"
                type="button"
                onClick={() => {
                  if (confirm("Retire this question from future use?"))
                    void send(
                      {
                        op: "question",
                        bankId,
                        previous: prior,
                        retire: true,
                        content: { content: original, key: previous.key },
                      },
                      url,
                    );
                }}
              >
                Retire question
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
export function EditQuestion({
  bankId,
  id,
  endpoint,
  base,
  readQuestion = readAuthorQuestion,
  label = "Edit private question",
}: {
  bankId: string;
  id: string;
  endpoint?: string;
  base?: string;
  readQuestion?: (bankId: string, questionId: string) => Promise<Author | null>;
  label?: string;
}) {
  const [q, set] = useState<Author | null>(null),
    [failed, fail] = useState(false);
  const ready = useEditorReady();
  if (!ready) return <EditorPending label="Preparing the question editor…" />;
  return q ? (
    <>
      <QuestionEditor
        bankId={bankId}
        previous={q}
        endpoint={endpoint}
        base={base}
      />
      <Button variant="ghost" onClick={() => set(null)}>
        Close editor
      </Button>
    </>
  ) : (
    <>
      <Button
        variant="outline"
        onClick={async () => {
          try {
            const value = await readQuestion(bankId, id);
            if (value) set(value);
            else fail(true);
          } catch {
            fail(true);
          }
        }}
      >
        {label}
      </Button>
      {failed && <p role="alert">Question unavailable. Refresh to retry.</p>}
    </>
  );
}
