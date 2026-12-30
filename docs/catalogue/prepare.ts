import { readFileSync } from "node:fs";
import { practiceDrafts } from "../../src/server/application/composition/practice-drafts";
import { createLearningActivity } from "../../src/server/modules/learning/domain/activity/learning-activity";

const read = (name: string) =>
  readFileSync(new URL(name + ".txt", import.meta.url), "utf8")
    .trim()
    .split("\n");
const groups = (name: string) =>
  read(name)
    .join("\n")
    .split("# ")
    .slice(1)
    .map((group) => group.trim().split("\n"));
const provenance = {
  version: 1,
  author: "OpenAI Codex",
  origin: "Original AI-assisted draft for VocaClin",
  rights: "Company clearance pending",
  academic: "Review pending",
  publication: "Draft",
  scope:
    "English practice only. All scenarios are fictional. No clinical guidance or qualification.",
};

function draft(line: string, id: string, index: number, prior?: string) {
  const [title, passage, question, answer] = line.split("|");
  const instruction = "Read the example and answer in your own words.";
  const prompt = `${passage}\n\n${question}`;
  const explanation = `Model answer: ${answer}. The example states: “${passage}”`;
  const base = {
    id,
    title,
    schemaVersion: 1,
    version: 1,
    skills: ["reading"],
    description: instruction,
  };
  const grade = { schemaVersion: 1, activityId: id, activityVersion: 1 };
  const formats = [
    {
      type: "reading",
      payload: {
        blocks: [
          { type: "paragraph", text: passage },
          { type: "paragraph", text: question },
        ],
      },
    },
    { type: "short_answer", payload: { prompt } },
    {
      type: "single_choice",
      payload: {
        prompt: "Which answer fits the example? " + prompt,
        options: [
          { id: "a", text: answer },
          { id: "b", text: "The example does not give this information." },
        ],
      },
    },
    {
      type: "true_false",
      payload: { statement: `${prompt}\nThe answer is “${answer}”.` },
    },
    {
      type: "fill_in_the_blank",
      payload: {
        prompt: [
          { type: "text", text: prompt + " Answer: " },
          { type: "blank", id: "a" },
        ],
      },
    },
    {
      type: "speaking_practice",
      skills: ["speaking"],
      payload: {
        prompt,
        instructions:
          "Practise saying the answer aloud. Compare your wording with the example.",
      },
    },
    {
      type: "extended_response",
      skills: ["writing"],
      payload: {
        prompt:
          prompt +
          " Write a short reply that answers the question and explains your reasoning.",
      },
    },
    {
      type: "matching",
      payload: {
        prompt: "Match each part of the exchange to its purpose.",
        leftItems: [
          { id: "a", text: question },
          { id: "b", text: answer },
        ],
        rightItems: [
          { id: "c", text: "Response" },
          { id: "d", text: "Request for information" },
        ],
      },
    },
    {
      type: "ordering",
      payload: {
        prompt: "Put the context, question and response in order.",
        items: [
          { id: "c", text: answer },
          { id: "a", text: passage },
          { id: "b", text: question },
        ],
      },
    },
    {
      type: "multiple_choice",
      payload: {
        prompt: prompt + " Select the answer and its supporting evidence.",
        options: [
          { id: "a", text: answer },
          { id: "b", text: passage },
          { id: "c", text: "The information is missing." },
        ],
      },
    },
  ];
  const keys = [
    undefined,
    { explanation },
    { correctOptionId: "a", explanation },
    { expectedAnswer: true, explanation },
    { blanks: [{ blankId: "a", acceptedAnswers: [answer] }], explanation },
    { rubric: [explanation] },
    { rubric: [explanation, "Give a reason supported by the text."] },
    {
      pairs: [
        { leftId: "a", rightId: "d" },
        { leftId: "b", rightId: "c" },
      ],
      explanation,
    },
    { orderedItemIds: ["a", "b", "c"], explanation },
    { correctOptionIds: ["a", "b"], explanation },
  ];
  const format = formats[index % formats.length];
  const key = keys[index % formats.length];
  const activity = createLearningActivity({
    content: { ...base, ...format },
    evaluation: key && { ...grade, type: format.type, answerKey: key },
  });
  return {
    objective: question,
    prerequisite: prior ?? null,
    evidence: { competency: title, version: 1, event: "completion" },
    model: explanation,
    ...activity,
  };
}

export function prepareCatalogue() {
  const courses = groups("activities").map(([header, ...lines], i) => {
    const [title, domain, level] = header.split("|");
    const id = `course-${i + 1}`;
    return {
      id,
      title,
      domain,
      proposedLevel: level,
      activities: lines.map((line, j) =>
        draft(line, `${id}-${j + 1}`, j, j ? `${id}-${j}` : undefined),
      ),
    };
  });
  const standalone = read("standalone").map((line, i) => ({
    ...draft(line, `practice-${i + 1}`, i),
    domain: i < 20 ? "general-english" : "healthcare-english",
  }));
  const examinations = practiceDrafts(read("practice").join("\n"));
  return { provenance, courses, standalone, examinations };
}
