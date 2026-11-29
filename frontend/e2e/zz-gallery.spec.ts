import { test, expect } from "@playwright/test";
import { dates, plan, logged } from "./fixtures/gallery";
import AxeBuilder from "@axe-core/playwright";

test("representative gallery uses independently checked synthetic history", async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const original = await (await request.get("/api/preferences")).json();
  const sessions: string[] = [],
    measurements: string[] = [],
    templates: string[] = [];
  try {
    // Managed Playwright always creates a separate temporary database for this suite.
    expect(await (await request.get("/api/sessions")).json()).toEqual([]);
    await request.put("/api/preferences", {
      data: {
        ...original,
        display_name: "Demo athlete",
        weekly_session_goal: 3,
      },
    });
    for (const upper of [true, false]) {
      const id = crypto.randomUUID();
      templates.push(id);
      expect(
        (
          await request.put("/api/templates/" + id, {
            data: {
              name: `${upper ? "Upper" : "Lower"} body · synthetic`,
              exercises: plan(5, upper),
            },
          })
        ).status(),
      ).toBe(200);
    }
    for (let week = 0; week < 6; week++) {
      for (const [index, upper] of [true, false].entries()) {
        const id = crypto.randomUUID();
        sessions.push(id);
        expect(
          (
            await request.put("/api/sessions/" + id, {
              data: {
                name: `${upper ? "Upper" : "Lower"} body · synthetic`,
                day: dates[week][index],
                status: "completed",
                template_id: templates[index],
                planned_sets: 10,
                sets: logged(week, upper),
              },
            })
          ).status(),
        ).toBe(200);
      }
      const id = crypto.randomUUID();
      measurements.push(id);
      expect(
        (
          await request.put("/api/measurements/" + id, {
            data: {
              day: dates[week][0],
              weight_kg: 79.5 - week * 0.2,
              waist_cm: 88 - week * 0.3,
            },
          })
        ).status(),
      ).toBe(200);
    }
    const a = await (
      await request.get("/api/analytics?start=2026-10-20&end=2026-11-28")
    ).json();
    // Paper totals: 6*(2620+3000) + (199+345)*15 - 300 - 600 = 40,980 kg.
    expect(a.completed_sets).toBe(118);
    expect(a.external_load_volume_kg).toBe(40980);
    expect(a.consistency.training_sessions).toBe(12);
    expect(a.weekly).toHaveLength(6);
    expect(a.monthly).toHaveLength(2);
    expect(a.adherence.percent).toBe(98.3);
    expect(a.muscles.chest.direct_sets).toBe(18);
    expect(a.muscles.shoulders.direct_sets).toBe(11);
    expect(a.muscles.shoulders.indirect_sets).toBe(36);
    await page.clock.setFixedTime(new Date("2026-11-28T12:00:00Z"));
    await page.goto("/#intelligence");
    await page.getByLabel("From date").fill("2026-10-20");
    await page.getByLabel("Through date").fill("2026-11-28");
    await page.getByRole("button", { name: "Apply dates" }).click();
    await expect(
      page.locator(".metric").filter({ hasText: "Completed sets" }),
    ).toContainText("118");
    await page
      .getByRole("combobox", { name: "Recorded exercise" })
      .selectOption("Barbell_Bench_Press_-_Medium_Grip");
    await expect(
      page
        .getByRole("region", { name: "Exercise progression history" })
        .getByRole("row"),
    ).toHaveCount(7);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: "../docs/screenshots/intelligence.png",
      fullPage: true,
      animations: "disabled",
    });
    await page
      .locator("section.content-panel")
      .filter({
        has: page.getByRole("heading", {
          name: "Exercise progression",
          exact: true,
        }),
      })
      .screenshot({
        path: "../docs/screenshots/progression.png",
        animations: "disabled",
      });
    await page.getByRole("button", { name: "Monthly", exact: true }).click();
    await page
      .locator("section.content-panel")
      .filter({
        has: page.getByRole("region", { name: "Training distribution" }),
      })
      .screenshot({
        path: "../docs/screenshots/monthly-distribution.png",
        animations: "disabled",
      });
    await page.goto("/#overview");
    await expect(
      page.locator(".metric").filter({ hasText: "Recorded training sessions" }),
    ).toContainText("12");
    await page.screenshot({
      path: "../docs/screenshots/overview.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.goto("/#body");
    await expect(
      page
        .getByRole("region", { name: "Measurement history" })
        .getByRole("row"),
    ).toHaveCount(7);
    await page.screenshot({
      path: "../docs/screenshots/body-trends.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.goto("/#training");
    await expect(page.locator(".history-list button")).toHaveCount(12);
    await page.locator(".history-list button").first().click();
    await expect(page.getByLabel("Session name")).toHaveValue(
      "Lower body · synthetic",
    );
    await page.screenshot({
      path: "../docs/screenshots/history.png",
      animations: "disabled",
    });
  } finally {
    for (const id of sessions) await request.delete("/api/sessions/" + id);
    for (const id of measurements)
      await request.delete("/api/measurements/" + id);
    for (const id of templates) await request.delete("/api/templates/" + id);
    await request.put("/api/preferences", { data: original });
  }
});
