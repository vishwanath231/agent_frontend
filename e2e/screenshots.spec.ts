// Regenerates docs/screenshots at 1280, 1440 and 1920 px (mock data). Run with SCREENSHOTS=1.
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

const WIDTHS = [1280, 1440, 1920];
const SHOTS: [string, string, string][] = [
  ["sales-dashboard", USERS.salesHead, "/sales"],
  ["enquiry-360", USERS.salesHead, "/sales/enquiries/ENQ-2026-000418"],
  ["quotation-builder", USERS.salesHead, "/sales/quotations/QUO-2026-0142"],
  ["approval-detail", USERS.salesHead, "/platform/approvals/APR-2026-0301"],
  ["procurement-dashboard", USERS.purchaseManager, "/procurement"],
  ["rfq-detail", USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121"],
  ["quote-review", USERS.purchaseExec, "/procurement/quotations/SQ-2026-0301"],
  ["comparison", USERS.purchaseManager, "/procurement/comparisons/CMP-2026-0061"],
  ["selection", USERS.purchaseManager, "/procurement/comparisons/CMP-2026-0061?select=1"],
  ["agent-monitor", USERS.operator, "/platform/agents"],
  ["operations-overview", USERS.operator, "/platform/operations"],
  ["operations-cost", USERS.operator, "/platform/operations?tab=cost"],
  ["admin", USERS.admin, "/platform/admin"],
  ["mail-simulator", USERS.admin, "/platform/mail-simulator"],
];

test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to regenerate docs/screenshots");

test("login", async ({ page }) => {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto("/login");
    await page.evaluate(() => sessionStorage.removeItem("mock.session"));
    await page.goto("/login");
    await page.screenshot({ path: `docs/screenshots/login-${w}.png` });
  }
});

for (const [name, user, path] of SHOTS) {
  test(name, async ({ page }) => {
    await login(page, user);
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(path);
      await expect(page.locator("[data-slot=skeleton]")).toHaveCount(0, { timeout: 15_000 });
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `docs/screenshots/${name}-${w}.png` });
    }
  });
}
