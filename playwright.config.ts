import { defineConfig, devices } from "@playwright/test";

// Two targets:
//  - "mock" (default): the console with MSW Chapter 13 fixtures (`vite --mode mock`). Safe, no backend needed.
//  - "live": the console against a real agent-backend (dev/demo only). Opt-in: E2E_LIVE=1 and E2E_PASSWORD
//    (the demo password, from your environment — never committed). Creates records in that database.
const MOCK_URL = process.env.E2E_MOCK_URL ?? "http://localhost:5174";
// The mock server the suite starts (when none answers at MOCK_URL) listens on MOCK_URL's own port, so E2E_MOCK_URL alone
// moves the whole suite to another port (e.g. when 5174 is taken by another dev server).
const MOCK_PORT = new URL(MOCK_URL).port || "5174";
// E2E_CHANNEL=chrome|msedge uses an installed browser instead of `npx playwright install chromium`.
const channel = process.env.E2E_CHANNEL || undefined;
const LIVE_URL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { viewport: { width: 1440, height: 900 }, locale: "en-IN", timezoneId: "Asia/Kolkata", trace: "retain-on-failure" },
  projects: [
    { name: "mock", testIgnore: /live\..*spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, channel, baseURL: MOCK_URL } },
    { name: "live", testMatch: /live\..*spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, channel, baseURL: LIVE_URL }, timeout: 300_000 },
  ],
  webServer: process.env.E2E_LIVE
    ? undefined
    : { command: `npx vite --mode mock --port ${MOCK_PORT} --strictPort`, url: MOCK_URL, reuseExistingServer: true, timeout: 120_000 },
});
