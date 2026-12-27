import { expect, test } from "@playwright/test";

/**
 * Signed-out boundary coverage for cohort and learner reporting.
 * Authenticated cohort report rendering, role restrictions (Evaluator/Learner
 * denied, Teacher read-only), cross-tenant unavailability and export denial are
 * implemented server-side and exercised by tests/unit/reporting and
 * tests/module-integration/reporting. Authenticated browser execution remains
 * an explicit outstanding verification item.
 */
test("report routes and filters require authentication", async ({ page }) => {
  test.setTimeout(90_000);
  for (const path of [
    "/institution/reports",
    "/institution/reports?organizationId=org-1",
    "/institution/reports?organizationId=org-1&cohortId=cohort-1",
    "/institution/reports?organizationId=org-1&learnerId=learner-1",
    "/institution/reports?organizationId=org-1&cohortId=cohort-1&learnerId=learner-1",
    "/learn/results",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});

test("report routes do not disclose organization data without authentication", async ({
  request,
}) => {
  const response = await request.get(
    "/institution/reports?organizationId=org-1",
    {
      headers: { Accept: "text/html" },
      maxRedirects: 0,
    },
  );
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain("redirect_url=");
  const body = await response.text();
  expect(body).not.toContain("Cohort report");
  expect(body).not.toContain("Learner report");
});
