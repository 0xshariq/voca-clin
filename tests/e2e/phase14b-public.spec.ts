import { expect, test } from "@playwright/test";

test("public search and enquiry expose bounded inputs without service guarantees", async ({
  page,
}) => {
  await page.goto("/discovery/search");
  await expect(page.getByRole("searchbox")).toHaveAttribute("maxlength", "100");
  await page.goto("/institutions/enquiry");
  await expect(
    page.getByRole("button", { name: "Send enquiry" }),
  ).toBeEnabled();
  await expect(page.getByText(/working days/)).toHaveCount(0);
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  for (const [id, length] of Object.entries({
    organisation: 160,
    country: 100,
    "contact-person": 120,
    "work-email": 254,
  })) {
    await expect(page.locator(`#${id}`)).toHaveAttribute(
      "maxlength",
      String(length),
    );
  }
});

test("anonymous requests cannot read private notifications", async ({
  request,
}) => {
  expect((await request.get("/api/v1/notifications")).status()).toBe(401);
});
