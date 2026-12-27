import { describe, expect, it } from "vitest";
import { assignmentResourcePicker } from "@/features/organizations/components/assignment-resource-options";

const options = [
  { key: "examinations::platform::::platform-exam::v1", label: "First" },
  { key: "curriculum::platform::::course-a::v2", label: "Second" },
];

describe("assignmentResourcePicker", () => {
  it("selects the assignment's saved resource instead of the first option", () => {
    const savedKey = "curriculum::platform::::course-a::v2";

    const picker = assignmentResourcePicker({
      options,
      savedKey,
      savedLabel: "Second",
    });

    expect(picker.selected).toBe(savedKey);
    expect(picker.options).toEqual(options);
  });

  it("keeps an unavailable saved resource selected and adds it as an option", () => {
    const savedKey = "examinations::organization::org-1::exam-9::v4";

    const picker = assignmentResourcePicker({
      options,
      savedKey,
      savedLabel: "Examination · exam-9 · version v4",
    });

    expect(picker.selected).toBe(savedKey);
    expect(picker.options[0]).toEqual({
      key: savedKey,
      label: "Examination · exam-9 · version v4 (currently assigned)",
    });
    expect(picker.options).toHaveLength(options.length + 1);
    expect(picker.options.slice(1)).toEqual(options);
  });
});
