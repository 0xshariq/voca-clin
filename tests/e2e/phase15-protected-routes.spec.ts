import { expect, test } from "@playwright/test";

test("protects the new learner, institution and appeal entry points", async ({
  page,
}) => {
  for (const path of [
    "/learn/settings/access",
    "/learn/settings/privacy",
    "/learn/support/reports/new",
    "/institution/settings",
    "/institution/organizations/application/example",
    "/institution/support/appeals",
    "/account/appeals",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});
