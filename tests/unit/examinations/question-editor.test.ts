import { expect, it, vi } from "vitest";
import { keyText } from "@/features/question-bank/components/question-editor";

vi.mock("@/server/actions/examinations/assessment", () => ({}));
it("renders keyed lines by field ID while keeping ordering sequence", () => {
  const fields = [
    { id: "a", label: "First" },
    { id: "b", label: "Second" },
  ];
  const right = [
    { id: "x", label: "X" },
    { id: "y", label: "Y" },
  ];
  expect(
    keyText(
      {
        type: "matching",
        pairs: [
          { left: "b", right: "x" },
          { left: "a", right: "y" },
        ],
      },
      fields,
      right,
    ),
  ).toBe("Y\nX");
  expect(
    keyText(
      {
        type: "fill_in_the_blank",
        blanks: [
          { id: "b", alternatives: ["two"] },
          { id: "a", alternatives: ["one", "1"] },
        ],
      },
      fields,
      [],
    ),
  ).toBe("one|1\ntwo");
  expect(keyText({ type: "ordering", sequence: ["b", "a"] }, fields, [])).toBe(
    "Second\nFirst",
  );
});
