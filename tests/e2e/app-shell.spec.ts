import { expect, test } from "@playwright/test";

test("homepage follows the approved public design at desktop size", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");

  await expect(page).toHaveTitle(/VocaClin/);
  await expect(
    page.getByRole("heading", {
      name: "Communicate with confidence in every healthcare setting.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Primary navigation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frequently asked questions" }),
  ).toBeVisible();
});

test("Explore learning links reach the section and cards have accessible names", async ({
  page,
}) => {
  await page.goto("/");

  await page.setViewportSize({ width: 1440, height: 960 });
  const learningCard = page.locator("#explore-learning");
  await expect(learningCard).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Healthcare language" }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Explore learning" })
    .click();
  await expect(page).toHaveURL(/#explore-learning$/);

  await page
    .locator(".public-footer")
    .getByRole("link", { name: "Explore learning" })
    .click();
  await expect(page).toHaveURL(/#explore-learning$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Explore learning" })
    .click();
  await expect(page).toHaveURL(/#explore-learning$/);
});

test("authentication screens provide an accessible skip target and email sign-in", async ({
  page,
}) => {
  await page.goto("/sign-in");

  const skipLink = page.getByRole("link", { name: "Skip to authentication" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#auth-form$/);
  await expect(page.locator("#auth-form")).toBeFocused();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByRole("link", { name: /sign up/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
});

test("mobile navigation reaches the how-it-works section", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const menu = page.getByRole("button", { name: "Open navigation menu" });
  await expect(menu).toBeVisible();
  await expect(page.locator(".mobile-navigation")).toHaveAttribute(
    "data-hydrated",
    "true",
  );
  await menu.click();

  const mobileNavigation = page.getByRole("navigation", {
    name: "Mobile navigation",
  });
  await expect(mobileNavigation).toBeVisible();
  await mobileNavigation.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await expect(
    page.getByRole("heading", {
      name: "One connected journey, from first lesson to next step.",
    }),
  ).toBeVisible();
});

test("public access and enquiry screens render their designed entry states", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await expect(
    page.getByRole("region", { name: "Welcome back" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);

  await page.goto("/sign-up");
  await expect(
    page.getByRole("region", { name: "Create your VocaClin account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);

  await page.goto("/institutions/enquiry");
  await expect(
    page.getByRole("heading", { name: "Your enquiry" }),
  ).toBeVisible();
  await expect(page.getByLabel("Organisation name *")).toBeVisible();
});

test("institution cohort and assignment workspaces require authentication", async ({
  page,
}) => {
  await page.goto("/institution/cohorts");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  await expect(page.getByLabel("Email address")).toBeVisible();

  await page.goto("/institution/assignments");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("private routes redirect members and keep staff pages closed", async ({
  page,
}) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in\?redirect_url=/);

  await page.goto("/learn");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  await expect(page.getByLabel("Email address")).toBeVisible();

  await page.goto("/learn/lesson.html");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
});
