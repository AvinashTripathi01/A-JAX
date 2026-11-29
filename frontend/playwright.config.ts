import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const testData = mkdtempSync(join(tmpdir(), "ajax-e2e-"));
const python = process.env.AJAX_PYTHON || join(root, ".venv/bin/python");
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: {
    baseURL: process.env.AJAX_TEST_URL || "http://127.0.0.1:5179",
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  reporter: "list",
  webServer: process.env.AJAX_TEST_URL
    ? undefined
    : [
        {
          command: `"${python}" -m uvicorn backend.server:app --host 127.0.0.1 --port 8877`,
          cwd: root,
          url: "http://127.0.0.1:8877/api/exercises",
          env: {
            AJAX_DB_PATH: join(testData, "test.sqlite3"),
            AJAX_ALLOWED_ORIGINS: "http://127.0.0.1:5179",
          },
          reuseExistingServer: false,
        },
        {
          command: "npm run preview -- --port 5179 --strictPort",
          cwd: join(root, "frontend"),
          url: "http://127.0.0.1:5179",
          env: { AJAX_API_URL: "http://127.0.0.1:8877" },
          reuseExistingServer: false,
        },
      ],
});
