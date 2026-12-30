import { expect, test } from "@playwright/test";

test("public footer connects every section without losing existing home anchors", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.locator(".public-footer");
  for (const path of [
    "/about",
    "/products",
    "/blog",
    "/careers",
    "/contact",
    "/partners",
    "/testimonials",
    "/faq",
    "/privacy",
    "/terms",
    "/institutions/enquiry",
    "/#how-it-works",
    "/#explore-learning",
    "/#capabilities",
  ]) {
    await expect(footer.locator(`a[href="${path}"]`)).toBeVisible();
  }
  await footer.getByRole("link", { name: "Blog and insights" }).click();
  await page.getByRole("link", { name: "Read article" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Practising a clear handover in English",
  );
  await expect(
    page.getByRole("link", { name: "All articles" }),
  ).toHaveAttribute("href", "/blog");
});

test("public FAQ, contact and institution routes work on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/faq");
  await page
    .getByRole("button", {
      name: "Can I use the same account for an institution?",
    })
    .click();
  await expect(page.getByText(/One identity is used/)).toBeVisible();
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Contact" })
    .click();
  await expect(
    page.getByRole("link", { name: "care@vocaclin.cv" }),
  ).toHaveAttribute("href", "mailto:care@vocaclin.cv");
  await page
    .getByRole("link", { name: "Make an institutional enquiry" })
    .click();
  await expect(
    page.getByRole("button", { name: "Send enquiry" }),
  ).toBeVisible();
  await expect(
    page.locator("form").getByRole("link", { name: "Privacy notice" }),
  ).toHaveAttribute("href", "/privacy");
});

test("public search metadata excludes private areas and unapproved documents", async ({
  request,
}) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const sitemap = await response.text();
  expect(sitemap).toContain(
    "https://vocaclin.cv/blog/practising-a-clear-handover",
  );
  expect(sitemap).not.toMatch(
    /\/(admin|learn|privacy|terms|institution\/|api\/)/,
  );
  for (const slug of ["/blog/unknown", "/careers/unknown"]) {
    const page = await request.get(slug);
    expect(await page.text()).toContain("Page unavailable");
  }
});
