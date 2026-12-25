import { expect, test } from "@playwright/test";

test("private assessment and authoring routes require authentication", async ({
  page,
}) => {
  test.setTimeout(90000);
  for (const path of [
    "question-banks",
    "question-banks/sample",
    "assessments",
    "assessments/create",
    "assessments/sample",
    "assessments/sample/edit",
    "assessments/sample/attempts/a",
    "assessments/sample/history/a",
    "assessments/results/a",
  ]) {
    await page.goto(`/learn/${path}`);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});
test("reserved operations screens remain unavailable", async ({ request }) => {
  for (const path of ["examinations", "question-banks"])
    expect((await request.get(`/admin/${path}`)).status()).toBe(404);
});
