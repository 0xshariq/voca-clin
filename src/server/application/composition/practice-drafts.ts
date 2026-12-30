import { authorQuestion } from "@/shared/contracts/question-bank/authoring";
export function practiceDrafts(source: string) {
  const groups = source
    .trim()
    .split("# ")
    .slice(1)
    .map((group) => group.trim().split("\n"));
  if (groups.length !== 4 || groups.some((g) => g.length !== 26))
    throw new Error("Invalid practice catalogue.");
  const prompts = new Set<string>();
  return groups.map(([title, ...lines], i) => {
    const domain = i < 2 ? "general_language" : "healthcare_language";
    const questions = lines.map((line, j) => {
      const [prompt, correct, other, third, explanation] = line.split("|");
      if (!explanation?.trim() || prompts.has(prompt))
        throw new Error("Missing explanation or duplicate question.");
      prompts.add(prompt);
      const options = [correct, other, third].map((label, k) => ({
        label,
        id: `00000000-0000-4000-8000-${String(1000 * i + 10 * j + k).padStart(12, "0")}`,
      }));
      const option = options[0].id;
      const type = "single_choice";
      const item = authorQuestion.parse({
        content: {
          prompt,
          domain,
          difficulty: i % 2 ? "intermediate" : "beginner",
          fields: {
            type,
            options: [...options.slice(j % 3), ...options.slice(0, j % 3)],
          },
        },
        key: { type, option },
      });
      return {
        id: `exam-${i + 1}-${j + 1}`,
        version: 1,
        explanation,
        objective: title,
        ...item,
      };
    });
    return {
      title,
      domain,
      instructions: "Choose one answer per question. This is practice only.",
      durationMinutes: 30,
      retakes: "unlimited",
      questions,
    };
  });
}
