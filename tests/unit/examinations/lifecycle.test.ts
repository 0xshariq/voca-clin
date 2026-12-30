import { expect, it } from "vitest";
import {
  coverage,
  delivery,
  eligibleAt,
  freezeVersion,
  present,
  processDeadlines,
  resolveDeadline,
  update,
  validateDraft,
} from "@/server/modules/examinations";
import { requireDeliverableVersion } from "@/server/modules/examinations/domain/examination";
import { createVersion, validKey } from "@/server/modules/question-bank";
import { fixture, uuid } from "../../fixtures/examination";

it("keeps answers through late offline processing and never rewrites terminal attempts", () => {
  const { attempt, change } = fixture();
  const saved = update(attempt, change, 3000);
  const expired = resolveDeadline(saved, 80000, null);
  expect(expired).toMatchObject({
    submitted: 61000,
    updated: 80000,
    status: "expired",
    state: { answers: [["true"]] },
  });
  expect(resolveDeadline(expired, 99999, null)).toBe(expired);
  expect(() => update(attempt, change, 61000)).toThrow(/expired/);
  expect(resolveDeadline(attempt, 61000, null).status).toBe("expired");
});
it.each([
  60999, 61000, 61001,
])("resolves loss effective at %i by event time", (effective) => {
  const { attempt } = fixture();
  const next = resolveDeadline(attempt, 99999, {
    kind: "revocation",
    actor: "owner",
    reason: "withdrawn",
    source: "record",
    effective,
  });
  expect(next.status).toBe(effective <= 61000 ? "frozen" : "expired");
  expect(next.submitted).toBe(effective <= 61000 ? null : 61000);
  expect(resolveDeadline(next, 100000, null)).toBe(next);
});
it("checks uninterrupted grant union and excludes post-gap renewal", () => {
  const grant = (start: number, end: number) => ({
    id: uuid(),
    startsAt: new Date(start),
    endsAt: new Date(end),
    revokedAt: null,
  });
  expect(coverage([grant(0, 30), grant(30, 80)], 10, 65, "grant")).toBeNull();
  expect(
    coverage([grant(0, 30), grant(31, 80)], 10, 65, "grant"),
  ).toMatchObject({ effective: 30, kind: "entitlement_expired" });
  expect(
    coverage([{ ...grant(0, 30), revokedAt: new Date(20) }], 10, 30, "grant"),
  ).toMatchObject({ effective: 20, kind: "revocation" });
  expect(eligibleAt([], 10)).toBe(false);
});
it("does not overwrite acknowledged answers or double submit", () => {
  const { attempt, change } = fixture();
  const saved = update(attempt, change, 2000);
  expect(update(saved, change, 3000)).toBe(saved);
  expect(() => update(saved, { ...change, mutation: uuid() }, 3000)).toThrow(
    /changed/,
  );
  const command = { ...change, revision: 1, submit: true, mutation: uuid() };
  const done = update(saved, command, 4000);
  expect(update(done, command, 5000)).toBe(done);
  expect(resolveDeadline(done, 100000, null)).toBe(done);
  expect(() =>
    update(attempt, { ...change, answer: [], submit: true }, 2000),
  ).toThrow(/Complete/);
  expect(() =>
    update(attempt, { ...change, answer: ["unknown"] }, 2000),
  ).toThrow();
});
it("retains logical question identity and protects model answers across versions", () => {
  const { bank, input, question, version, attempt } = fixture();
  const next = createVersion(
    bank,
    { ...input, key: { type: "true_false", value: false } },
    question,
  );
  expect(next.id).toBe(question.id);
  expect(next.version).not.toBe(question.version);
  expect(version.questions[0].key).toEqual(input.key);
  expect(JSON.stringify(delivery(attempt, 1000))).not.toMatch(
    /"key"|correct|explanation|reference|actor|learner/,
  );
  expect(() =>
    createVersion(
      { ...bank, owner: { kind: "personal", id: "other" } },
      input,
      question,
    ),
  ).toThrow();
});
it("validates explicit intent, unsupported media and invalid navigation at activation", () => {
  const { exam, question } = fixture();
  expect(() => freezeVersion(exam, [{ ...question, key: null }])).toThrow(
    /key/,
  );
  exam.draft.settings.evaluationIntent = "self_practice";
  expect(
    freezeVersion(exam, [{ ...question, key: null }]).definition.settings
      .evaluationIntent,
  ).toBe("self_practice");
  exam.draft.settings.backward = false;
  expect(() => freezeVersion(exam, [question])).toThrow(/flagging/);
  exam.draft.settings.flagging = false;
  exam.draft.sections[0].groups[0].material = {
    kind: "audio",
    media: { id: uuid(), version: uuid() },
  };
  expect(() => freezeVersion(exam, [question])).toThrow(/Audio/);
  expect(() =>
    validateDraft({ ...exam.draft, purpose: "formal" }, exam.owner),
  ).toThrow();
  expect(() =>
    validateDraft({ ...exam.draft, domain: "medical_knowledge" }, exam.owner),
  ).toThrow();
});
it("keeps mixed group order, shared material and stable option references", () => {
  const { bank, exam, question, input } = fixture();
  const options = ["Alpha", "Beta"].map((label) => ({ label, id: uuid() }));
  const other = createVersion(bank, {
    content: { ...input.content, fields: { type: "single_choice", options } },
    key: { type: "single_choice", option: options[0].id },
  });
  const group = exam.draft.sections[0].groups[0];
  group.questions.push({ id: other.id, version: other.version });
  const version = freezeVersion(exam, [other, question]);
  const items = present(version, () => 0);
  expect(items.map((i) => i.question.id)).toEqual([question.id, other.id]);
  expect(items[1].optionOrder).toEqual([1, 0]);
  expect(items[1].material).toEqual(items[0].material);
  expect(
    validKey(other.content, { type: "single_choice", option: uuid() }),
  ).toBe(false);
  expect(JSON.stringify(items)).not.toContain('"key"');
});
it("continues a bounded batch after failure and retries only failed work", async () => {
  const { attempt } = fixture();
  const second = { ...attempt, id: uuid() };
  const r = await processDeadlines([attempt, second], async (a) => {
    if (a.id === attempt.id) throw new Error();
  });
  expect(r).toEqual({ checked: 2, failed: [attempt.id] });
  expect((await processDeadlines([attempt], async () => {})).failed).toEqual(
    [],
  );
});
it("binds private alternatives, matching and ordering to stable identifiers", () => {
  const { bank, input } = fixture();
  const items = ["one", "two"].map((label) => ({ id: uuid(), label }));
  const [a, b] = items.map((i) => i.id);
  const content = (fields: unknown, key: unknown) =>
    createVersion(bank, { content: { ...input.content, fields }, key });
  const blanks = { type: "fill_in_the_blank", blanks: items };
  expect(
    content(blanks, {
      type: blanks.type,
      blanks: [
        { id: a, alternatives: ["first", "one"] },
        { id: b, alternatives: ["second"] },
      ],
    }).key,
  ).toBeTruthy();
  expect(() =>
    content(blanks, {
      type: blanks.type,
      blanks: [{ id: a, alternatives: ["a"] }],
    }),
  ).toThrow();
  const order = { type: "ordering", items };
  expect(() =>
    content(order, { type: order.type, sequence: [a, a] }),
  ).toThrow();
  expect(
    content(order, { type: order.type, sequence: [b, a] }).key,
  ).toBeTruthy();
  const matching = { type: "matching", left: items, right: items };
  expect(() =>
    content(matching, {
      type: matching.type,
      pairs: [
        { left: a, right: b },
        { left: b, right: b },
      ],
    }),
  ).toThrow();
  const choices = { type: "multiple_choice", options: items };
  expect(() =>
    content(choices, { type: choices.type, options: [a, a] }),
  ).toThrow();
  expect(() =>
    content(choices, { type: choices.type, options: [uuid()] }),
  ).toThrow();
});
it("excludes private reference text even on self-authored exams", () => {
  const { bank, exam, input } = fixture();
  for (const type of ["short_answer", "extended_response"]) {
    const q = createVersion(bank, {
      content: { ...input.content, fields: { type } },
      key: { type, reference: "private exemplification" },
    });
    exam.draft.sections[0].groups[0].questions = [
      { id: q.id, version: q.version },
    ];
    expect(JSON.stringify(present(freezeVersion(exam, [q])))).not.toContain(
      "private exemplification",
    );
  }
});
it("retains the original attempt across renewal after a break or loss exactly at start", () => {
  const { attempt } = fixture();
  const loss = coverage(
    [
      {
        id: uuid(),
        startsAt: new Date(0),
        endsAt: new Date(1000),
        revokedAt: null,
      },
    ],
    1000,
    61000,
    "grant",
  );
  expect(resolveDeadline(attempt, 90000, loss)).toMatchObject({
    status: "frozen",
    loss: { kind: "entitlement_expired", effective: 1000 },
    submitted: null,
  });
  const issued = {
    id: uuid(),
    startsAt: new Date(0),
    issuedAt: new Date(4000),
    endsAt: null,
    revokedAt: null,
  };
  expect(
    coverage(
      [
        {
          id: uuid(),
          startsAt: new Date(0),
          endsAt: new Date(3000),
          revokedAt: null,
        },
        issued,
      ],
      1000,
      61000,
      "eligibility",
    )?.effective,
  ).toBe(3000);
});

it("preserves effective access when a revoked grant overlaps uninterrupted coverage", () => {
  const grant = {
    id: "a",
    startsAt: new Date(0),
    endsAt: new Date(100),
    revokedAt: new Date(20),
  };
  expect(
    coverage([grant, { ...grant, id: "b", revokedAt: null }], 10, 50, "grant"),
  ).toBeNull();
  expect(coverage([grant], 10, 50, "grant")).toMatchObject({
    kind: "revocation",
    effective: 20,
  });
});

it("enforces the approved examination configuration without rewriting historical versions", () => {
  const { exam, version } = fixture();
  const original = structuredClone(version);
  const input = exam.draft;
  const check = (change: Partial<typeof input>) =>
    validateDraft({ ...input, ...change }, exam.owner);
  expect(
    check({
      settings: { ...input.settings, durationMinutes: 240, attemptLimit: 100 },
    }).settings.durationMinutes,
  ).toBe(240);
  for (const settings of [{ durationMinutes: 241 }, { attemptLimit: 101 }])
    expect(() =>
      check({ settings: { ...input.settings, ...settings } }),
    ).toThrow();
  expect(() => check({ title: "a".repeat(161) })).toThrow();
  expect(() => check({ sections: [] })).toThrow();
  const section = input.sections[0];
  expect(() =>
    check({
      sections: Array.from({ length: 21 }, () => ({ ...section, id: uuid() })),
    }),
  ).toThrow();
  expect(() =>
    check({
      sections: [
        {
          ...section,
          groups: Array.from({ length: 21 }, () => ({
            ...section.groups[0],
            id: uuid(),
          })),
        },
      ],
    }),
  ).toThrow();
  const groups = [100, 101].map((count) => ({
    ...section.groups[0],
    id: uuid(),
    questions: Array.from({ length: count }, () => ({
      id: uuid(),
      version: uuid(),
    })),
  }));
  expect(() => check({ sections: [{ ...section, groups }] })).toThrow();
  expect(version).toEqual(original);
});

it("requires objective keys for new platform delivery and preserves personal unmarked practice", () => {
  const { version, question } = fixture();
  const platform = {
    ...version,
    owner: { kind: "platform" as const, id: "platform" },
    definition: {
      ...version.definition,
      settings: { ...version.definition.settings, evaluationIntent: undefined },
    },
  };
  expect(() =>
    requireDeliverableVersion({
      ...platform,
      questions: [{ ...question, key: null }],
    }),
  ).toThrow(/objective/);
  expect(() =>
    requireDeliverableVersion({
      ...platform,
      questions: [
        {
          ...question,
          content: { ...question.content, domain: "healthcare_language" },
        },
      ],
    }),
  ).toThrow(/domain/);
  const written = {
    ...question,
    content: { ...question.content, fields: { type: "short_answer" as const } },
    key: { type: "short_answer" as const, reference: "Example" },
  };
  expect(() =>
    requireDeliverableVersion({ ...platform, questions: [written] }),
  ).toThrow(/objective/);
  expect(() =>
    requireDeliverableVersion({
      ...version,
      questions: [written],
      definition: {
        ...version.definition,
        settings: {
          ...version.definition.settings,
          evaluationIntent: "self_practice",
        },
      },
    }),
  ).not.toThrow();
});
