import { expect, test } from "@playwright/test";

/**
 * Signed-out boundary coverage for private institutional examinations.
 * Authenticated authoring, assignment, attempt limits and deadline submission
 * require Clerk test sessions that are unavailable here; they remain an
 * outstanding verification item and are covered at domain/module level by
 * tests/unit/organizations, tests/module-integration/organizations and the
 * examinations engine tests.
 */
test("private institutional examination routes require authentication", async ({
  page,
}) => {
  test.setTimeout(90_000);
  for (const path of [
    "/institution/question-banks?organizationId=org-1",
    "/institution/examinations/create?organizationId=org-1",
    "/institution/examinations/exam-1/edit?organizationId=org-1",
    "/learn/assessments",
    "/learn/results",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});

test("reserved platform examination authoring interfaces stay unavailable", async ({
  request,
}) => {
  for (const path of ["examinations", "question-banks", "reports"]) {
    const response = await request.get(`/admin/${path}`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain("/sign-in");
  }
});
