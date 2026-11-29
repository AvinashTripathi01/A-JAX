import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("unsaved workout recovers after reload and navigation uses browser history", async ({
  page,
}) => {
  await page.goto("/#workouts");
  await page.getByRole("button", { name: "New workout", exact: true }).click();
  await page.getByLabel("Workout name").fill("Unsubmitted recovery test");
  await page.getByText("Add an exercise", { exact: true }).click();
  await page.getByLabel("Find exercise").fill("Barbell Curl");
  await page.locator(".picker-results button").first().click();
  await page.getByLabel("Reps exercise 1 set 1", { exact: true }).fill("7");
  await page.reload();
  await expect(page.getByLabel("Workout name")).toHaveValue(
    "Unsubmitted recovery test",
  );
  await expect(
    page.getByLabel("Reps exercise 1 set 1", { exact: true }),
  ).toHaveValue("7");
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Overview/ })
    .click();
  await page.goBack();
  await expect(page.getByLabel("Workout name")).toHaveValue(
    "Unsubmitted recovery test",
  );
});
test("catalog outage has an actionable retry", async ({ page }) => {
  await page.route("**/api/exercises", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Catalog unavailable for test" }),
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Catalog unavailable for test",
  );
  await page.unroute("**/api/exercises");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("147 exercises", { exact: true })).toBeVisible();
});
test("all workspaces remain usable at phone and laptop widths", async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 768 });
    for (const path of [
      "workouts",
      "training",
      "intelligence",
      "overview",
      "body",
      "preferences",
    ]) {
      await page.goto("/#" + path);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.getByText("Loading workspace…")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const result = await new AxeBuilder({ page }).analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});
test("template ordering and snapshots survive later edits", async ({
  page,
  request,
}) => {
  const id = crypto.randomUUID();
  const name = "Snapshot " + Date.now();
  await request.put("/api/templates/" + id, {
    data: {
      name,
      exercises: [
        {
          exercise_id: "Barbell_Curl",
          sets: [{ reps: 8, total_external_load_kg: 20, rest_seconds: 30 }],
        },
        {
          exercise_id: "Barbell_Bench_Press_-_Medium_Grip",
          sets: [{ reps: 10, total_external_load_kg: 40, rest_seconds: 60 }],
        },
      ],
    },
  });
  await page.goto("/#workouts");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await page.getByRole("button", { name: "Move exercise 2 up" }).click();
  await page.getByRole("button", { name: "Save workout", exact: true }).click();
  await expect(page.getByText("Workout saved.")).toBeVisible();
  await page
    .getByRole("button", { name: "Start workout", exact: true })
    .click();
  await expect(page.locator(".logged-set").first()).toContainText(
    "Barbell Bench Press",
  );
  await page
    .locator(".logged-set")
    .first()
    .getByRole("button", { name: "Complete set", exact: true })
    .click();
  await expect(page.getByText("Set recorded.", { exact: true })).toBeVisible();
  await page
    .locator(".logged-set")
    .nth(1)
    .getByRole("button", { name: "Skip set", exact: true })
    .click();
  await expect(page.getByText("Set skipped.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(
    page.getByText("Workout completed. Saved to history."),
  ).toBeVisible();
  await request.delete("/api/templates/" + id);
  const sessions = await (await request.get("/api/sessions")).json();
  const session = sessions.find((s: { name: string }) => s.name === name);
  const stored = await (
    await request.get("/api/sessions/" + session.id)
  ).json();
  expect(stored.planned_sets).toBe(2);
  expect(stored.sets[1].skipped).toBe(true);
  expect(stored.sets[0].planned_reps).toBe(10);
  await request.delete("/api/sessions/" + session.id);
});

test("populated workout and execution are accessible on mobile", async ({
  page,
  request,
}) => {
  const id = crypto.randomUUID();
  await request.put("/api/templates/" + id, {
    data: {
      name: "Release review · upper body",
      exercises: [
        {
          exercise_id: "Barbell_Curl",
          sets: [{ reps: 8, total_external_load_kg: 20, rest_seconds: 90 }],
        },
      ],
    },
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#workouts");
  await page
    .getByRole("button", { name: /Release review · upper body/ })
    .click();
  await expect(
    page.getByLabel("Reps exercise 1 set 1", { exact: true }),
  ).toHaveValue("8");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
  ).toEqual([]);
  await page.screenshot({
    path: "../docs/screenshots/workout-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Start workout", exact: true })
    .click();
  await expect(page.locator(".logged-set")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
  ).toEqual([]);
  await page.screenshot({
    path: "../docs/screenshots/execution-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await request.delete("/api/templates/" + id);
});

test("HTTP boundary rejects unrelated localhost application ports", async ({
  request,
}) => {
  const before = await (await request.get("/api/preferences")).json();
  for (const origin of [
    "http://127.0.0.1:9999",
    "http://localhost:9999",
    "http://127.0.0.1:5174",
  ]) {
    const result = await request.put("/api/preferences", {
      headers: { Origin: origin, "Sec-Fetch-Site": "same-site" },
      data: { ...before, display_name: "Must not save" },
    });
    expect(result.status()).toBe(403);
  }
  expect(await (await request.get("/api/preferences")).json()).toEqual(before);
  const valid = await request.put("/api/preferences", {
    headers: {
      Origin: "http://127.0.0.1:5179",
      "Sec-Fetch-Site": "same-origin",
    },
    data: before,
  });
  expect(valid.status()).toBe(200);
});
