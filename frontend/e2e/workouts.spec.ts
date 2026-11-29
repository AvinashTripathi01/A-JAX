import { test, expect } from "@playwright/test";
test("explorer to persistent template, duplicate and delete", async ({
  page,
  request,
}) => {
  const name = "Browser template " + Date.now();
  await page.goto("/");
  await page.locator(".exercise-row").first().click();
  await page
    .getByRole("button", { name: "Add to workout", exact: true })
    .click();
  await page.getByLabel("Workout name").fill(name);
  await page.getByLabel("Reps exercise 1 set 1", { exact: true }).fill("8");
  await page.getByLabel("Load kg exercise 1 set 1", { exact: true }).fill("25");
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(page.getByText("Workout saved.", { exact: true })).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "01Workouts" })
    .count()
    .catch(() => 0);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Workouts/ })
    .click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(
    page.getByLabel("Reps exercise 1 set 1", { exact: true }),
  ).toHaveValue("8");
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(
    page.getByText("Workout duplicated.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete template", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm delete", exact: true })
    .click();
  await expect(
    page.getByText("Template deleted. Recorded sessions are unchanged."),
  ).toBeVisible();
  // Delete only this test's uniquely named synthetic record.
  const templates = await (await request.get("/api/templates")).json();
  for (const t of templates.filter((t: { name: string }) => t.name === name))
    await request.delete("/api/templates/" + t.id);
});
