import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("recorded analytics and date filtering", async ({ page, request }) => {
  const id = crypto.randomUUID();
  await request.put("/api/sessions/" + id, {
    data: {
      name: "Analytics browser fixture",
      day: "2020-02-01",
      sets: [
        { exercise_id: "Barbell_Curl", reps: 10, total_external_load_kg: 20 },
      ],
    },
  });
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Muscle intelligence/ })
    .click();
  await page.getByLabel("From date").fill("2020-02-01");
  await page.getByLabel("Through date").fill("2020-02-01");
  await page.getByRole("button", { name: "Apply dates" }).click();
  await expect(
    page.locator(".metric").filter({ hasText: "External-load volume (kg)" }),
  ).toContainText("200");
  await expect(
    page.getByRole("heading", { name: "Exercise progression" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Monthly", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "2020-02", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "../docs/screenshots/intelligence.png",
    fullPage: true,
    animations: "disabled",
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await request.delete("/api/sessions/" + id);
});
