// WCAG 2.1 AA checks with axe-core on the main screens, signed in as the role that uses each one.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

const SCREENS: [string, string, string][] = [
  [USERS.salesExec, "/sales", "UI-SA-01"],
  [USERS.salesExec, "/sales/enquiries", "UI-SA-02"],
  [USERS.salesExec, "/sales/enquiries/ENQ-2026-000418", "UI-SA-03"],
  [USERS.salesHead, "/sales/customers", "UI-SA-04"],
  [USERS.salesHead, "/sales/opportunities", "UI-SA-05"],
  [USERS.salesHead, "/sales/quotations/QUO-2026-0142", "UI-SA-06"],
  [USERS.salesHead, "/sales/inventory", "UI-SA-07"],
  [USERS.salesHead, "/sales/communications", "UI-SA-08"],
  [USERS.salesHead, "/sales/activity", "UI-SA-09"],
  [USERS.salesHead, "/sales/reports", "UI-SA-10"],
  [USERS.purchaseManager, "/procurement", "UI-PR-01"],
  [USERS.purchaseManager, "/procurement/shortages", "UI-PR-02"],
  [USERS.purchaseManager, "/procurement/requisitions/PR-2026-0087", "UI-PR-03"],
  [USERS.purchaseManager, "/procurement/suppliers", "UI-PR-04"],
  [USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121", "UI-PR-06"],
  [USERS.purchaseExec, "/procurement/quotations/SQ-2026-0301", "UI-PR-07"],
  [USERS.purchaseManager, "/procurement/comparisons/CMP-2026-0061", "UI-PR-08"],
  [USERS.purchaseManager, "/procurement/selection/CMP-2026-0061", "UI-PR-09"],
  [USERS.purchaseManager, "/procurement/purchase-orders", "UI-PR-10"],
  [USERS.purchaseManager, "/procurement/tracking", "UI-PR-12"],
  [USERS.purchaseManager, "/procurement/communications", "UI-PR-13"],
  [USERS.purchaseExec, "/procurement/communications?tab=followups", "UI-PR-13 supplier follow-ups (S-3)"],
  [USERS.purchaseManager, "/procurement/executions", "UI-PR-14"],
  [USERS.salesHead, "/platform/approvals", "UI-PL-02"],
  [USERS.salesHead, "/platform/approvals/APR-2026-0301", "UI-PL-03"],
  [USERS.operator, "/platform/agents", "UI-PL-04"],
  [USERS.salesHead, "/platform/agents?tab=summaries&summary=ART-2026-0901", "UI-PL-04 daily activity summary (Stage 2, P-02 §10)"],
  [USERS.operator, "/platform/operations", "OPS-COST (proposed)"],
  [USERS.auditor, "/platform/audit", "UI-PL-05"],
  [USERS.admin, "/platform/admin", "UI-PL-06"],
  [USERS.admin, "/platform/admin?tab=mail", "UI-PL-06 mail (proposed)"],
  [USERS.salesHead, "/platform/notifications", "UI-PL-07"],
  [USERS.admin, "/platform/mail-simulator", "UI-PL-08"],
];

test("login page has no WCAG A/AA violations", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(() => sessionStorage.removeItem("mock.session"));
  await page.goto("/login");
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
});

for (const [user, path, id] of SCREENS) {
  test(`${id} ${path} has no WCAG A/AA violations`, async ({ page }) => {
    await login(page, user);
    await page.goto(path);
    await expect(page.locator("[data-slot=skeleton]")).toHaveCount(0, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}]`)).toEqual([]);
  });
}
