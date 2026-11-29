import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("catalog filters, anatomy keyboard selection and details", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("147 exercises", { exact: true })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Muscle involvement" })
    .selectOption("primary");
  await expect(page.getByText("84 exercises", { exact: true })).toBeVisible();
  await page.getByLabel("Search exercises").fill("bench");
  await page
    .getByRole("combobox", { name: "Equipment", exact: true })
    .selectOption("barbell");
  await expect(page.locator(".exercise-row").first()).toContainText(/bench/i);
  await page.locator(".exercise-row").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Primary muscle");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: "Female", exact: true }).click();
  await page
    .getByRole("combobox", { name: "View", exact: true })
    .selectOption("BACK");
  await expect(page.locator(".bodies svg")).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Muscle group", exact: true })
    .selectOption("neck");
  await expect(
    page.getByRole("heading", { name: "neck", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "View", exact: true })
    .selectOption("BOTH");
  await page.locator("path[role=button][aria-label*=chest]").first().focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "chest", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search exercises").fill("zzznomatch");
  await expect(page.getByText("No movements match.")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.screenshot({
    path: "../docs/screenshots/explorer-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
test("mobile navigation and layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("147 exercises", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Menu: toggle navigation" }).click();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Muscle explorer" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "../docs/screenshots/explorer-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});
