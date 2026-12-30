import { expect, test } from "@playwright/test";

/**
 * Signed-out boundary coverage for the Phase 13 institution assignment
 * workflow. Authenticated Clerk sessions are not available in this test
 * environment; the authenticated assignment/progress flow remains an explicit
 * outstanding verification item recorded in docs/decisions/phase-13-institutional-workflows.md.
 */
test("institution assignment and role routes require authentication", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const path of [
    "/institution/assignments",
    "/institution/assignments?organizationId=org-1",
    "/institution/members?organizationId=org-1",
    "/institution/cohorts?organizationId=org-1",
    "/institution/cohorts/cohort-1?organizationId=org-1",
    "/institution/question-banks?organizationId=org-1",
    "/institution/question-banks/bank-1?organizationId=org-1",
    "/institution/examinations?organizationId=org-1",
    "/institution/examinations/create?organizationId=org-1",
    "/institution/examinations/exam-1?organizationId=org-1",
    "/institution/examinations/exam-1/edit?organizationId=org-1",
    "/institution/reports?organizationId=org-1",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});

test("institution authoring writes do not execute without a session", async ({
  request,
}) => {
  const response = await request.post(
    "/institution/examinations?organizationId=org-1",
    {
      headers: { Accept: "text/html" },
      maxRedirects: 0,
      form: { title: "Unauthorized bank" },
    },
  );
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain("redirect_url=");
});

test("institution report export attempts require authentication", async ({
  page,
  browserName,
}) => {
  // WebKit needs Clerk's development browser initialized before a cross-site handshake.
  if (browserName === "webkit") {
    await page.goto("/sign-in");
    await expect(page.getByLabel("Email address")).toBeVisible();
  }
  await page.goto("/institution/reports?organizationId=org-1");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
});
