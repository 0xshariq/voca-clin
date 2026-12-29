import { expect, it } from "vitest";
import { approvalActionPolicies } from "@/server/modules/platform-operations/domain/approvals/approval-request";
import { prepareCatalogue } from "../../docs/catalogue/prepare";

it("validates isolated original drafts and keeps the review and publication gates open", () => {
  const { courses, standalone, examinations, provenance } = prepareCatalogue();
  expect(provenance).toMatchObject({
    academic: "Review pending",
    rights: "Company clearance pending",
    publication: "Draft",
  });
  expect(courses).toHaveLength(6);
  expect(standalone).toHaveLength(30);
  for (const course of courses) {
    expect(course.activities).toHaveLength(12);
    course.activities.forEach((activity, i) => {
      expect(activity.prerequisite).toBe(
        course.activities[i - 1]?.content.id ?? null,
      );
    });
  }
  const activities = [...courses.flatMap((c) => c.activities), ...standalone];
  expect(new Set(activities.map((a) => a.content.id)).size).toBe(102);
  expect(new Set(activities.map((a) => a.content.type)).size).toBe(10);
  expect(examinations).toHaveLength(4);
  const prompts = new Set<string>();
  for (const exam of examinations) {
    expect(exam.questions).toHaveLength(25);
    for (const q of exam.questions) {
      prompts.add(q.content.prompt);
      expect(q.explanation).toBeTruthy();
      if (
        q.content.fields.type !== "single_choice" ||
        q.key?.type !== "single_choice"
      )
        throw new Error("Expected objective item");
      const answer = q.key.option;
      expect(q.content.fields.options.some((o) => o.id === answer)).toBe(true);
    }
  }
  expect(prompts.size).toBe(100);
});

it("requires independent approval for individual examination eligibility", () => {
  expect(approvalActionPolicies.exam_eligibility).toMatchObject({
    requiredRequesterCapability: "pilot.request",
    requiredApproverCapability: "pilot.approve",
    alwaysRequiresIndependentApproval: true,
  });
});
