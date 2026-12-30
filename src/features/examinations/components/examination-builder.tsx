"use client";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/vocaclin/button";
import { Card, CardContent } from "@/components/vocaclin/card";
import { Input } from "@/components/vocaclin/input";
import { Textarea } from "@/components/vocaclin/textarea";
import type { Draft } from "@/shared/contracts/examinations/examination";
import type { Reference } from "@/shared/contracts/question-bank/question";
import {
  EditorPending,
  PickValue,
  Toggle,
  useCommand,
  useEditorReady,
} from "./controls";
export const blankDraft: Draft = {
  title: "",
  instructions: "",
  description: "",
  purpose: "practice",
  domain: "general_language",
  difficulty: "unspecified",
  visibility: "private",
  framework: null,
  settings: {
    evaluationIntent: "self_practice",
    durationMinutes: 30,
    attemptLimit: null,
    shuffleQuestions: false,
    shuffleOptions: false,
    backward: true,
    flagging: false,
    allowUnanswered: false,
    review: true,
  },
  sections: [],
};
function move<T>(list: T[], index: number, by: number) {
  const to = index + by;
  if (to >= 0 && to < list.length)
    [list[index], list[to]] = [list[to], list[index]];
}
function Arrange({
  index,
  total,
  adjust,
}: {
  index: number;
  total: number;
  adjust: (by: number) => void;
}) {
  return (
    <span className="flex flex-wrap gap-1">
      <Button variant="outline" disabled={!index} onClick={() => adjust(-1)}>
        Move up
      </Button>
      <Button
        variant="outline"
        disabled={index + 1 === total}
        onClick={() => adjust(1)}
      >
        Move down
      </Button>
      <Button variant="ghost" onClick={() => adjust(0)}>
        Remove
      </Button>
    </span>
  );
}
export const institutionBlankDraft: Draft = {
  ...blankDraft,
  purpose: "formal",
  visibility: "institution_restricted",
  settings: { ...blankDraft.settings, evaluationIntent: "evaluated" },
};

export function Builder({
  existing,
  questions,
  mode = "personal",
  endpoint,
  base = "/learn/assessments",
  bankBase = "/learn/question-banks",
}: {
  existing?: { id: string; revision: number; draft: Draft };
  questions: (Reference & { prompt: string; bank: string })[];
  mode?: "personal" | "institution" | "platform";
  endpoint?: string;
  base?: string;
  bankBase?: string;
}) {
  const institutional = mode === "institution";
  const platform = mode === "platform";
  const [d, set] = useState<Draft>(
    existing?.draft ??
      (platform
        ? {
            ...blankDraft,
            visibility: "eligible_platform",
            settings: { ...blankDraft.settings, evaluationIntent: undefined },
          }
        : institutional
          ? institutionBlankDraft
          : blankDraft),
  );
  const { busy, message, send } = useCommand(endpoint);
  const ready = useEditorReady();
  const s = d.settings;
  function edit(fn: (next: Draft) => void) {
    const next = structuredClone(d);
    fn(next);
    set(next);
  }
  const used = new Set(
    d.sections.flatMap((section) =>
      section.groups.flatMap((g) => g.questions.map((q) => q.id)),
    ),
  );
  function save(action: string) {
    void send(
      {
        op: "exam",
        existing: existing && { id: existing.id, revision: existing.revision },
        content: d,
        action,
      },
      (id) => `${base}/${id}`,
    );
  }
  if (!ready)
    return <EditorPending label="Preparing the examination editor…" />;
  return (
    <div className="grid gap-5">
      <Card>
        <CardContent className="grid gap-4">
          <Label className="grid gap-2">
            Title
            <Input
              maxLength={160}
              value={d.title}
              onChange={(e) => set({ ...d, title: e.target.value })}
            />
          </Label>
          <Label className="grid gap-2">
            Description
            <Textarea
              value={d.description}
              onChange={(e) => set({ ...d, description: e.target.value })}
            />
          </Label>
          <Label className="grid gap-2">
            Instructions
            <Textarea
              value={d.instructions}
              onChange={(e) => set({ ...d, instructions: e.target.value })}
            />
          </Label>
          <div className="flex flex-wrap gap-4">
            <PickValue
              label="Purpose"
              value={d.purpose}
              options={
                institutional
                  ? ["formal", "mock", "practice"]
                  : ["mock", "practice"]
              }
              onChange={(purpose) =>
                set({
                  ...d,
                  purpose,
                  settings: {
                    ...s,
                    evaluationIntent: platform
                      ? undefined
                      : purpose === "practice"
                        ? "self_practice"
                        : "evaluated",
                  },
                })
              }
            />
            {!platform && (
              <>
                {" "}
                <PickValue
                  label="Evaluation intent"
                  options={["evaluated", "self_practice"]}
                  value={s.evaluationIntent ?? "self_practice"}
                  onChange={(v) =>
                    edit((x) => {
                      x.settings.evaluationIntent = v;
                    })
                  }
                />
                <p>
                  Self-practice is non-evaluated. Evaluated intent requires
                  objective answer keys. Marking is unavailable in this release
                  phase.
                </p>
              </>
            )}
            <PickValue
              label="Domain"
              value={d.domain}
              options={
                institutional
                  ? [
                      "general_language",
                      "healthcare_language",
                      "medical_knowledge",
                    ]
                  : ["general_language", "healthcare_language"]
              }
              onChange={(domain) => set({ ...d, domain })}
            />
            <PickValue
              label="Difficulty"
              value={d.difficulty}
              options={["unspecified", "beginner", "intermediate", "advanced"]}
              onChange={(difficulty) => set({ ...d, difficulty })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["durationMinutes", "attemptLimit"] as const).map((k) => (
              <Label key={k}>
                {k === "durationMinutes" ? "Minutes" : "Attempt limit"}
                <Input
                  type="number"
                  min="1"
                  max={k === "durationMinutes" ? 240 : 100}
                  placeholder={
                    k === "durationMinutes" ? "Untimed" : "Unlimited"
                  }
                  value={s[k] ?? ""}
                  onChange={(e) =>
                    edit((x) => {
                      x.settings[k] = e.target.value
                        ? Number(e.target.value)
                        : null;
                    })
                  }
                />
              </Label>
            ))}
          </div>
          <div className="grid sm:grid-cols-2">
            {(
              [
                "shuffleQuestions",
                "shuffleOptions",
                "backward",
                "flagging",
                "allowUnanswered",
                "review",
              ] as const
            ).map((k, i) => (
              <Toggle
                key={k}
                value={s[k]}
                set={(v) =>
                  edit((x) => {
                    x.settings[k] = v;
                  })
                }
                label={
                  [
                    "Shuffle question groups",
                    "Shuffle eligible options",
                    "Allow backward navigation",
                    "Flag for review",
                    "Allow unanswered questions",
                    "Review before submitting",
                  ][i]
                }
              />
            ))}
          </div>
        </CardContent>
      </Card>
      <h2 className="text-xl font-bold">Questions and sections</h2>
      <p>
        Keep related questions together in a group. Groups can shuffle, but
        their questions stay in sequence. Leave section titles empty for an
        unlabelled section.
      </p>
      {!questions.length && (
        <a className="underline" href={bankBase}>
          {platform
            ? "Add questions to a platform bank first"
            : institutional
              ? "Add questions in an organization question bank first"
              : "Add questions in your private bank first"}
        </a>
      )}
      {d.sections.map((section, i) => {
        const change = (fn: (x: Draft["sections"][number]) => void) =>
          edit((x) => fn(x.sections[i]));
        return (
          <Card key={section.id}>
            <CardContent className="grid gap-4">
              <h3 className="font-bold">Section {i + 1}</h3>
              <Arrange
                index={i}
                total={d.sections.length}
                adjust={(by) =>
                  edit((x) =>
                    by ? move(x.sections, i, by) : x.sections.splice(i, 1),
                  )
                }
              />
              <Label className="grid gap-2">
                Section title
                <Input
                  value={section.title}
                  onChange={(e) =>
                    change((x) => {
                      x.title = e.target.value;
                    })
                  }
                />
              </Label>
              <Label className="grid gap-2">
                Section instructions
                <Textarea
                  value={section.instructions}
                  onChange={(e) =>
                    change((x) => {
                      x.instructions = e.target.value;
                    })
                  }
                />
              </Label>
              <PickValue
                label="Group order"
                value={
                  section.shuffle === null
                    ? "inherit"
                    : section.shuffle
                      ? "random"
                      : "fixed"
                }
                options={["inherit", "random", "fixed"]}
                onChange={(v) =>
                  change((x) => {
                    x.shuffle = v === "inherit" ? null : v === "random";
                  })
                }
              />
              {section.groups.map((g, j) => {
                const modify = (fn: (group: typeof g) => void) =>
                  change((x) => fn(x.groups[j]));
                return (
                  <div className="grid gap-3 rounded-xl border p-4" key={g.id}>
                    <h4 className="font-semibold">Group {j + 1}</h4>
                    <Arrange
                      index={j}
                      total={section.groups.length}
                      adjust={(by) =>
                        change((x) =>
                          by ? move(x.groups, j, by) : x.groups.splice(j, 1),
                        )
                      }
                    />
                    <PickValue
                      label="Shared material"
                      value={g.material?.kind ?? "none"}
                      options={["none", "passage", "case"]}
                      onChange={(kind) =>
                        modify((x) => {
                          x.material =
                            kind === "none" || kind === "audio"
                              ? null
                              : { kind, text: "" };
                        })
                      }
                    />
                    {g.material && g.material.kind !== "audio" && (
                      <Label className="grid gap-2">
                        Shared text
                        <Textarea
                          value={g.material.text}
                          onChange={(e) =>
                            modify((x) => {
                              if (x.material && "text" in x.material)
                                x.material.text = e.target.value;
                            })
                          }
                        />
                      </Label>
                    )}
                    {g.material?.kind === "audio" && (
                      <p>Audio delivery unavailable.</p>
                    )}
                    {g.questions.map((ref, k) => (
                      <div key={ref.id}>
                        <p>
                          {k + 1}.{" "}
                          {questions.find((q) => q.version === ref.version)
                            ?.prompt ??
                            "Earlier or retired version — remove to replace"}
                        </p>
                        <Arrange
                          index={k}
                          total={g.questions.length}
                          adjust={(by) =>
                            modify((x) =>
                              by
                                ? move(x.questions, k, by)
                                : x.questions.splice(k, 1),
                            )
                          }
                        />
                      </div>
                    ))}
                    <details>
                      <summary className="cursor-pointer font-semibold text-brand-teal">
                        Add a question
                      </summary>
                      {questions
                        .filter((q) => !used.has(q.id))
                        .map((q) => (
                          <Button
                            className="h-auto w-full justify-start whitespace-normal py-3 text-left"
                            key={q.id}
                            variant="ghost"
                            onClick={() =>
                              modify((x) =>
                                x.questions.push({
                                  id: q.id,
                                  version: q.version,
                                }),
                              )
                            }
                          >
                            {q.bank} · {q.prompt}
                          </Button>
                        ))}
                    </details>
                  </div>
                );
              })}
              <Button
                variant="outline"
                disabled={section.groups.length >= 20}
                onClick={() =>
                  change((x) =>
                    x.groups.push({
                      id: crypto.randomUUID(),
                      questions: [],
                      material: null,
                    }),
                  )
                }
              >
                Add group
              </Button>
            </CardContent>
          </Card>
        );
      })}
      <Button
        variant="outline"
        disabled={d.sections.length >= 20}
        onClick={() =>
          edit((x) =>
            x.sections.push({
              id: crypto.randomUUID(),
              title: "",
              instructions: "",
              shuffle: null,
              groups: [
                { id: crypto.randomUUID(), material: null, questions: [] },
              ],
            }),
          )
        }
      >
        Add section
      </Button>
      {message}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} variant="outline" onClick={() => save("draft")}>
          Save draft
        </Button>
        <Button disabled={busy} onClick={() => save("activate")}>
          {platform
            ? "Stage for review"
            : institutional
              ? "Publish examination"
              : "Activate privately"}
        </Button>
        {existing && !platform && (
          <Button
            disabled={busy}
            variant="destructive"
            onClick={() => {
              if (
                confirm(
                  "Retire this exam? Existing eligible attempts can continue.",
                )
              )
                save("retire");
            }}
          >
            Retire examination
          </Button>
        )}
      </div>
    </div>
  );
}
