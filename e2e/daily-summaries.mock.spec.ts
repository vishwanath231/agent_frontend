// Stage 2 Daily Activity Summaries (P-02 §10; JOB-08 19:00 IST). MSW fixtures; backend tests/test_daily_summary.py is the
// authority for the figures. Checks the six sections, the SLA breach alert, unavailable KPIs and the notification link.
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

test.describe("Stage 2 daily activity summaries", () => {
  test("sales head opens the AG-02 summary from the notification link and sees exactly the six sections", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/platform/agents?tab=summaries&summary=ART-2026-0901");
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name: /daily activity summary/ })).toBeVisible();
    for (const name of ["Completed tasks", "Pending tasks", "Failed tasks", "Critical alerts", "Recommendations", "Performance"]) {
      await expect(sheet.getByRole("region", { name })).toBeVisible();
    }
    await expect(sheet.getByRole("region")).toHaveCount(6);
    await expect(sheet.getByText("SLA breach", { exact: true })).toBeVisible();
    // A-S2-SUM-1 (revised): P1/P2 is not recorded, so it is shown as unavailable, never as a sum of other alerts
    const alerts = sheet.getByRole("region", { name: "Critical alerts" });
    await expect(alerts.getByText(/P1\/P2: no P1-P4 class is recorded/)).toBeVisible();
    await expect(alerts.getByText("Open SLA breaches", { exact: true }).first()).toBeVisible();
    await expect(sheet.getByText(/AP-QUO-SEND since/)).toBeVisible();
    await expect(sheet.getByText("Quote field error (%)")).toBeVisible();
    await expect(sheet.getByText("Unavailable").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).not.toHaveURL(/summary=/);
  });

  test("the list shows one summary per agent for the day", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/platform/agents?tab=summaries");
    await expect(page.getByRole("button", { name: "Open AG-02 summary for 2026-12-07" })).toBeVisible();
    await page.getByRole("button", { name: "Open AG-04 summary for 2026-12-07" }).click();
    await expect(page.getByRole("dialog").getByText("PARSE_FAILED", { exact: true })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("procurement.parse_failed")).toBeVisible();
  });
});
