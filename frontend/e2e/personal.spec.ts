import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("body entry, trend, preferences, dashboard and export", async ({
  page,
  request,
}) => {
  const original = await (await request.get("/api/preferences")).json();
  const before = await (await request.get("/api/measurements")).json();
  const beforeIds = new Set(before.map((r: { id: string }) => r.id));
  await page.goto("/");
  const nav = page.getByRole("navigation");
  await nav.getByRole("button", { name: /Body tracking/ }).click();
  await page.getByLabel("Measurement date").fill("2020-01-01");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("75");
  await page
    .getByRole("button", { name: "Save measurement", exact: true })
    .click();
  await expect(page.getByText("Measurement saved.")).toBeVisible();
  await page.getByLabel("Measurement date").fill("2020-02-01");
  await page.getByLabel("Weight (kg)", { exact: true }).fill("74.5");
  await page
    .getByRole("button", { name: "Save measurement", exact: true })
    .click();
  await expect(
    page.getByText("Change over selected entries: -0.5 kg."),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await nav.getByRole("button", { name: /Preferences/ }).click();
  await page.getByLabel("Display name").fill("Browser test");
  await page.getByLabel("Default rest (seconds)").fill("120");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export local data" }).click();
  expect((await downloaded).suggestedFilename()).toMatch(/ajax-export/);
  await nav.getByRole("button", { name: /Overview/ }).click();
  await expect(
    page.getByRole("heading", { name: "Browser test, make it your own." }),
  ).toBeVisible();
  await expect(
    page.locator(".metric").filter({ hasText: "Latest weight" }),
  ).toContainText("74.5");
  await page.screenshot({
    path: "../docs/screenshots/overview.png",
    fullPage: true,
    animations: "disabled",
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await request.put("/api/preferences", { data: original });
  const after = await (await request.get("/api/measurements")).json();
  for (const r of after)
    if (!beforeIds.has(r.id)) await request.delete("/api/measurements/" + r.id);
});
