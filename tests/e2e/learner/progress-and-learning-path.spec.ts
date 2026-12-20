import { expect, test } from "@playwright/test";

test("Phase 9 learner routes require an authenticated learner", async ({
  page,
}) => {
  for (const route of [
    "/learn/goals",
    "/learn/progress",
    "/learn/learning-path?goalId=01234567-89ab-4cde-8fab-0123456789ab",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
    await expect(page.getByLabel("Email address")).toBeVisible();
  }
});
