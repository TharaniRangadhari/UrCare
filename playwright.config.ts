import { defineConfig, devices } from "@playwright/test";

// End-to-end browser tests. They build the app and run it on port 3100 against its own
// database (data/e2e.db), which is reset to the seed data at the start of every run.
// Run with: npm run test:e2e
const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  // Tests share one database, so run them one at a time in a fixed order.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]]
    : [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    timezoneId: "Pacific/Auckland",
    locale: "en-NZ",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run db:reset && npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { DATABASE_FILE: "data/e2e.db", NEXT_TELEMETRY_DISABLED: "1" },
    stdout: "ignore",
    stderr: "pipe",
  },
});
