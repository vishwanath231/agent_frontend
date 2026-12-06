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
  // [role, user, shown, hidden, most links]. The platform admin sees every module and holds every permission (ADR-025);
  // other roles keep their own work. Master data (standalone, no ERP) is visible to every business reader;
  // who may change it is decided by the server.
  const CASES: [string, string, string[], string[], number][] = [
    ["sales executive", USERS.salesExec, ["Approvals", "Enquiries", "Quotations", "Pipeline", "Customers", "Master data"], ["Requisitions", "Agent monitor", "Operations & cost", "Mailboxes", "Audit log", "Mail simulator"], 18],
    ["purchase executive", USERS.purchaseExec, ["Approvals", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Master data"], ["Enquiries", "Quotations", "Operations & cost", "Audit log", "Mail simulator"], 18],
    ["platform admin", USERS.admin, ["Approvals", "Enquiries", "Quotations", "Pipeline", "Customers", "Requisitions", "RFQs", "Purchase orders", "Suppliers", "Agent monitor", "Operations & cost", "Mailboxes", "Audit log", "Settings", "Mail simulator", "Master data"], [], 21],
    ["auditor", USERS.auditor, ["Audit log", "Agent monitor", "Operations & cost", "Enquiries", "RFQs", "Master data"], ["Mailboxes", "Mail simulator"], 18],
  ];
  for (const [name, user, shown, hidden, most] of CASES) {
    test(`${name} sidebar matches the role`, async ({ page }) => {
      await login(page, user);
      const labels = await sidebarLabels(page);
      for (const l of shown) expect(labels).toContain(l);
      for (const l of hidden) expect(labels).not.toContain(l);
      expect(labels.length).toBeLessThanOrEqual(most);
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
    [USERS.operator, "/platform/agents?tab=usage&udays=30", /\/platform\/operations\?days=30&tab=cost$/],
    [USERS.operator, "/platform/agents?tab=usage&uagent=AG-04&upage=2", /\/platform\/operations\?agent=AG-04&page=2&tab=history$/],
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

// ADR-025: the platform admin can do everything in every module, approvals of any role included. The server decides
// (agent-backend tests/test_operations_and_admin.py); the pages follow the permissions and `actionable` it returns.
test.describe("platform admin: every module, full authority", () => {
  test.beforeEach(async ({ page }) => login(page, USERS.admin));

  test("a quotation opens with internal cost and margin", async ({ page }) => {
    await page.goto("/sales/quotations/QUO-2026-0142");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: /QUO-2026-0142/ }).first()).toBeVisible();
    await expect(main).not.toContainText("You do not have access");
    await expect(main.getByRole("button", { name: /Internal: cost and margin/ })).toBeVisible();
  });

  test("the admin approves a Sales Head approval (AP-QUO-SEND)", async ({ page }) => {
    await page.goto("/platform/approvals/APR-2026-0301");
    const bar = page.getByRole("region", { name: "Decision", exact: true });
    await bar.getByRole("button", { name: /Approve/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("region", { name: "Decision", exact: true })).toHaveCount(0);
    await expect(page.getByText(/approved/i).first()).toBeVisible();
  });

  test("supplier selection opens for the admin", async ({ page }) => {
    await page.goto("/procurement/comparisons/CMP-2026-0061?select=1");
    await expect(page.getByRole("dialog", { name: "Select supplier · CMP-2026-0061" })).toBeVisible();
    await expect(page.getByText("Selecting a supplier needs the procurement.select permission")).toHaveCount(0);
  });

  test("customer follow-ups can be drafted and sent for approval", async ({ page }) => {
    await page.goto("/sales/quotations/QUO-2026-0131?tab=followups");
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByText(/AP-FUP-SEND/)).toBeVisible();
    await expect(page.getByRole("main").getByRole("button", { name: /Save as new version|Request approval|Send/ }).first()).toBeVisible();
  });

  test("Operations & cost and Mailboxes open from the sidebar", async ({ page }) => {
    const nav = page.locator('[aria-label="Primary"]');
    await nav.getByRole("link", { name: "Operations & cost" }).click();
    await expect(page).toHaveURL(/\/platform\/operations$/);
    await expect(page.getByRole("region", { name: "Operations overview" })).toBeVisible();
    await nav.getByRole("link", { name: "Mailboxes" }).click();
    await expect(page).toHaveURL(/\/platform\/mail$/);
    await expect(page.getByRole("main")).not.toContainText("You do not have access");
  });
});

test.describe("Operations & cost", () => {
  test("is closed to roles without agents.read", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/platform/operations?tab=cost");
    await expect(page.getByText("You do not have access to this screen")).toBeVisible();
    await expect(page.getByRole("region", { name: "Totals" })).toHaveCount(0);
  });

  test("usage history filters are server-side and kept in the URL", async ({ page }) => {
    await login(page, USERS.operator);
    await page.goto("/platform/operations?tab=history");
    const table = page.getByRole("table", { name: "Usage history" });
    await expect(table.getByRole("row").nth(1)).toBeVisible();
    await page.getByRole("combobox", { name: "Agent" }).click();
    await page.getByRole("option", { name: "Procurement & Supplier" }).click();
    await expect(page).toHaveURL(/agent=AG-04/);
    await expect(table.getByRole("row").nth(1)).toContainText("Procurement & Supplier");
    await expect(table.getByText("Sales & CRM")).toHaveCount(0);
    await page.getByRole("combobox", { name: "Status" }).click();
    await page.getByRole("option", { name: "With failures" }).click();
    await expect(page).toHaveURL(/status=failed/);
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Agent" })).toContainText("Procurement & Supplier");
  });

  test("the Agent monitor's model-call card links to the aggregate view", async ({ page }) => {
    await login(page, USERS.operator);
    await page.goto("/platform/agents");
    await page.getByRole("link", { name: /LLM calls/ }).click();
    await expect(page).toHaveURL(/\/platform\/operations\?tab=cost$/);
    await expect(page.getByRole("region", { name: "Totals" })).toBeVisible();
  });
});
