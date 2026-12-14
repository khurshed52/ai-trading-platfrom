import { expect, test } from "@playwright/test";

test("loads the TradePro login page without external services", async ({ page }) => {
  await page.goto("/login");

  await expect(page).toHaveTitle(/Trade Pro/);
  await expect(
    page.getByRole("heading", { name: "Welcome Back!" }),
  ).toBeVisible();
});

test("navigates from login to registration locally", async ({ page }) => {
  await page.goto("/login");

  await page.getByRole("link", { name: "Create Account" }).click();

  await expect(page).toHaveURL(/\/register$/);
  await expect(
    page.getByRole("heading", { name: "Trade with us" }),
  ).toBeVisible();
});
