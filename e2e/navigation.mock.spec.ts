// Stage 3 navigation (MSW fixtures): role-based sidebar, retired routes redirecting to their consolidated home with ids
// and query parameters kept, deep links into views and tabs, notification-link resolvers, and their error states.
import { expect, test, type Page } from "@playwright/test";
import { login, USERS } from "./helpers";

async function sidebarLabels(page: Page) {
  const nav = page.locator('[aria-label="Primary"]');
  await expect(nav.getByRole("link").first()).toBeVisible();
  return (await nav.getByRole("link").allInnerTexts()).map((t) => t.trim()).filter(Boolean);
}

test.describe("role-based sidebar", () => {
  const CASES: [string, string, string[], string[]][] = [
    ["sales executive", USERS.salesExec, ["Approvals", "Enquiries", "Quotations", "Pipeline", "Customers"], ["Requisitions", "Agent monitor", "Audit log", "Mail simulator"]],
    ["purchase executive", USERS.purchaseExec, ["Approvals", "Requisitions", "RFQs", "Purchase orders", "Suppliers"], ["Enquiries", "Quotations", "Audit log", "Mail simulator"]],
    ["platform admin", USERS.admin, ["Agent monitor", "Audit log", "Settings", "Mail simulator"], ["Approvals", "Enquiries", "RFQs"]],
    ["auditor", USERS.auditor, ["Audit log", "Agent monitor", "Enquiries", "RFQs"], ["Mail simulator"]],
  ];
  for (const [name, user, shown, hidden] of CASES) {
    test(`${name} sees only its own work`, async ({ page }) => {
      await login(page, user);
      const labels = await sidebarLabels(page);
      for (const l of shown) expect(labels).toContain(l);
      for (const l of hidden) expect(labels).not.toContain(l);
      expect(labels.length).toBeLessThanOrEqual(17);
    });
  }
});

test.describe("retired routes redirect and keep ids and parameters", () => {
  const CASES: [string, string, RegExp][] = [
    [USERS.salesExec, "/sales/rfqs?srfq_q=Kaveri", /\/sales\/enquiries\?srfq_q=Kaveri&view=open_rfqs$/],
    [USERS.salesExec, "/sales/inventory", /\/sales\/enquiries\?view=open_rfqs$/],
    [USERS.salesHead, "/sales/followups", /\/sales\/quotations\?view=followups$/],
    [USERS.salesHead, "/sales/activity?entity=CUST-0042", /\/sales\/customers\/CUST-0042\?tab=activity$/],
    [USERS.purchaseManager, "/procurement/shortages?focus=SHT-2026-0031", /\/procurement\/requisitions\?focus=SHT-2026-0031&tab=shortages$/],
    [USERS.purchaseManager, "/procurement/tracking?tab=delays", /\/procurement\/purchase-orders\?view=delays$/],
    [USERS.purchaseExec, "/procurement/quotations?queue=review", /\/procurement\/rfqs\?view=quotes_to_review$/],
    [USERS.purchaseManager, "/procurement/comparisons", /\/procurement\/rfqs\?view=comparisons$/],
    [USERS.purchaseManager, "/procurement/selection/CMP-2026-0061", /\/procurement\/comparisons\/CMP-2026-0061\?select=1$/],
    [USERS.purchaseManager, "/procurement/executions", /\/platform\/agents\?agent=AG-04$/],
    [USERS.operator, "/platform/operations?days=30", /\/platform\/agents\?tab=usage&udays=30$/],
  ];
  for (const [user, from, to] of CASES) {
    test(`${from}`, async ({ page }) => {
      await login(page, user);
      await page.goto(from);
      await expect(page).toHaveURL(to);
      await expect(page.getByRole("main")).not.toContainText("You do not have access");
    });
  }

  test("a redirect does not bypass the target's permission check", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/procurement/tracking");
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\?view=open$/);
    await expect(page.getByText("You do not have access to this screen")).toBeVisible();
  });
});

test.describe("deep links into views and tabs", () => {
  test("a view is part of the URL and survives reload and back", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/sales/quotations");
    await page.getByRole("button", { name: /^Follow-ups/ }).click();
    await expect(page).toHaveURL(/view=followups/);
    await page.reload();
    await expect(page.getByRole("button", { name: /^Follow-ups/ })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).not.toHaveURL(/view=followups/);
  });

  test("a record tab opens directly", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    await page.goto("/procurement/rfqs/RFQ-2026-0121?tab=comparison");
    await expect(page.getByRole("tab", { name: /Comparison/ })).toHaveAttribute("aria-selected", "true");
  });

  test("procurement assistant history is the Agent monitor filtered to AG-04 (UI-PR-14)", async ({ page }) => {
    await login(page, USERS.purchaseManager);
    await page.goto("/platform/agents?agent=AG-04");
    await expect(page.getByRole("radio", { name: "Procurement assistant" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("radio", { name: "All agents" }).click();
    await expect(page).not.toHaveURL(/agent=AG-04/);
  });

  test("the active sidebar item follows detail routes outside its path", async ({ page }) => {
    await login(page, USERS.purchaseManager);
    await page.goto("/procurement/comparisons/CMP-2026-0061");
    await expect(page.locator('[aria-label="Primary"]').getByRole("link", { name: "RFQs" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("notification links resolve to the record", () => {
  test("a sales follow-up opens on its quotation", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/followups/FUP-2026-0011");
    await expect(page).toHaveURL(/\/sales\/quotations\/QUO-2026-0131\?tab=followups&fup=FUP-2026-0011$/);
  });

  test("a supplier reminder opens on its RFQ", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    await page.goto("/procurement/supplier-followups/SFU-2026-0001");
    await expect(page).toHaveURL(/\/procurement\/rfqs\/RFQ-2026-0124\?tab=reminders&fup=SFU-2026-0001$/);
  });

  test("an unknown follow-up shows the API error, not a blank page or a wrong record", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/followups/FUP-2099-9999");
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("NOT_FOUND", { timeout: 15_000 });
    await expect(alert.getByRole("button", { name: /Retry|Reload/ })).toBeVisible();
    await expect(page).toHaveURL(/\/sales\/followups\/FUP-2099-9999$/);
  });
});
