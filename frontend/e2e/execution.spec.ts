import { test, expect } from "@playwright/test";
test("log sets, timer, completion, retry identity and history editing", async ({
  page,
  request,
}) => {
  const name = "Browser session " + Date.now();
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Training log/ })
    .click();
  await page.getByRole("button", { name: "Start from scratch" }).click();
  await page.getByLabel("Session name").fill(name);
  await page.getByText("Add an exercise", { exact: true }).click();
  await page.getByLabel("Find exercise").fill("Barbell Curl");
  await page
    .locator(".picker-results button")
    .filter({ hasText: "Barbell Curl" })
    .first()
    .click();
  await page.getByLabel("Reps set 1", { exact: true }).fill("8");
  await page.getByLabel("Load kg set 1", { exact: true }).fill("20");
  await page.getByLabel("Rest seconds set 1", { exact: true }).fill("60");
  await page.getByRole("button", { name: "Complete set", exact: true }).click();
  await expect(page.getByText("Set recorded.", { exact: true })).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/0:5[0-9]|1:00/);
  await page
    .getByRole("button", { name: "Finish workout", exact: true })
    .click();
  await expect(
    page.getByText("Workout completed. Saved to history."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save completed workout", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Training log/ })
    .click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(page.getByLabel("Reps set 1", { exact: true })).toHaveValue("8");
  await page.getByLabel("Reps set 1", { exact: true }).fill("9");
  await page
    .getByRole("button", { name: "Save completed workout", exact: true })
    .click();
  await expect(
    page.getByText("Workout completed. Saved to history."),
  ).toBeVisible();
  const sessions = await (await request.get("/api/sessions")).json();
  const mine = sessions.filter((s: { name: string }) => s.name === name);
  expect(mine).toHaveLength(1);
  const saved = await (await request.get("/api/sessions/" + mine[0].id)).json();
  expect(saved.sets[0].reps).toBe(9);
  await request.delete("/api/sessions/" + mine[0].id);
});
