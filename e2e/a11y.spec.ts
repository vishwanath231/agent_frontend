// WCAG 2.1 AA checks with axe-core on the main screens, signed in as the role that uses each one.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { login, settled, USERS } from "./helpers";

// Stage 3: one entry per consolidated screen and per view / tab that now hosts a documented screen id.
// An optional 4th element names a dialog / sheet the route opens; axe runs once it is open and fully on screen.
const SCREENS: [string, string, string, { dialog: string }?][] = [
  [USERS.salesExec, "/sales", "UI-SA-01"],
  [USERS.salesExec, "/sales/enquiries", "UI-SA-02"],
  [USERS.salesExec, "/sales/enquiries?view=open_rfqs", "UI-SA-02 Open RFQs view (UI-SA-03 list)"],
  [USERS.salesExec, "/sales/enquiries/ENQ-2026-000418", "UI-SA-03 enquiry 360 with availability (UI-SA-07)"],
  [USERS.salesHead, "/sales/customers", "UI-SA-04"],
  [USERS.salesHead, "/sales/customers/CUST-0042?tab=activity", "UI-SA-04 customer activity (UI-SA-09)"],
  [USERS.salesHead, "/sales/opportunities", "UI-SA-05"],
  [USERS.salesHead, "/sales/quotations", "UI-SA-06 list"],
  [USERS.salesHead, "/sales/quotations/QUO-2026-0142", "UI-SA-06"],
  [USERS.salesHead, "/sales/quotations?view=followups", "UI-SA-08 follow-up queue"],
  [USERS.salesExec, "/sales/quotations/QUO-2026-0131?tab=followups", "UI-SA-08 follow-ups of a quotation"],
  [USERS.salesHead, "/sales/reports", "UI-SA-10"],
  [USERS.purchaseManager, "/procurement", "UI-PR-01"],
  [USERS.purchaseManager, "/procurement/requisitions?tab=shortages", "UI-PR-02 shortages tab"],
  [USERS.purchaseManager, "/procurement/requisitions", "UI-PR-03 list"],
  [USERS.purchaseManager, "/procurement/requisitions/PR-2026-0087", "UI-PR-03"],
  [USERS.purchaseManager, "/procurement/suppliers", "UI-PR-04"],
  [USERS.purchaseManager, "/procurement/suppliers/SUP-011?tab=mail", "UI-PR-05 supplier emails (UI-PR-13)"],
  [USERS.purchaseExec, "/procurement/rfqs", "UI-PR-06 list"],
  [USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121", "UI-PR-06"],
  [USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121?tab=comparison", "UI-PR-06 comparison tab (UI-PR-08)"],
  [USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121?tab=reminders", "UI-PR-06 reminders tab (UI-PR-13, S-3)"],
  [USERS.purchaseExec, "/procurement/rfqs/RFQ-2026-0121?tab=emails", "UI-PR-06 emails tab (UI-PR-13)"],
  [USERS.purchaseExec, "/procurement/quotations/SQ-2026-0301", "UI-PR-07"],
  [USERS.purchaseManager, "/procurement/comparisons/CMP-2026-0061", "UI-PR-08"],
  [USERS.purchaseManager, "/procurement/comparisons/CMP-2026-0061?select=1", "UI-PR-09 selection sheet", { dialog: "Select supplier · CMP-2026-0061" }],
  [USERS.purchaseManager, "/procurement/purchase-orders", "UI-PR-10 / UI-PR-12 open orders"],
  [USERS.purchaseManager, "/procurement/purchase-orders?view=delays", "UI-PR-12 delays view"],
  [USERS.purchaseManager, "/procurement/reports", "UI-PR-01 reports"],
  [USERS.salesHead, "/master-data/customers", "PROPOSED-MDM master data (customers)"],
  [USERS.salesHead, "/approvals", "UI-PL-02"],
  [USERS.salesHead, "/platform/approvals/APR-2026-0301", "UI-PL-03"],
  [USERS.operator, "/platform/agents", "UI-PL-04"],
  [USERS.purchaseManager, "/platform/agents?agent=AG-04", "UI-PL-04 procurement assistant (UI-PR-14)"],
  [USERS.salesHead, "/platform/agents?tab=summaries&summary=ART-2026-0901", "UI-PL-04 daily activity summary (Stage 2, P-02 §10)"],
  [USERS.operator, "/platform/agent-flow", "PROPOSED-AGENT-FLOW system overview"],
  [USERS.operator, "/platform/agent-flow?view=execution&workflow=WF-2026-0001", "PROPOSED-AGENT-FLOW execution flow"],
  [USERS.operator, "/platform/operations", "PROPOSED-OPS-COST overview"],
  [USERS.operator, "/platform/operations?tab=cost", "PROPOSED-OPS-COST cost & usage"],
  [USERS.admin, "/platform/operations?tab=gateway", "PROPOSED-OPS-COST gateway"],
  [USERS.admin, "/platform/operations?tab=history", "PROPOSED-OPS-COST usage history"],
  [USERS.admin, "/platform/mail", "PROPOSED-MAILBOXES (admin)"],
  [USERS.admin, "/sales/quotations/QUO-2026-0142", "UI-SA-06 as platform admin (ADR-025)"],
  [USERS.admin, "/procurement/comparisons/CMP-2026-0061?select=1", "UI-PR-09 as platform admin (ADR-025)", { dialog: "Select supplier · CMP-2026-0061" }],
  [USERS.auditor, "/platform/audit", "UI-PL-05"],
  [USERS.admin, "/platform/admin", "UI-PL-06"],
  [USERS.admin, "/platform/admin?tab=mail", "UI-PL-06 mail (proposed)"],
  [USERS.salesHead, "/platform/notifications", "UI-PL-07"],
  [USERS.admin, "/platform/mail-simulator", "UI-PL-08"],
];

for (const theme of ["light", "dark"] as const) {
  test(`login page has no WCAG A/AA violations (${theme} theme)`, async ({ page }) => {
    await page.goto("/login");
    await page.evaluate((t) => {
      sessionStorage.removeItem("mock.session");
      localStorage.setItem("app-theme", t);
    }, theme);
    await page.goto("/login");
    // past the session check ("Checking your session…" loader): the form itself is on screen
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
    await settled(page);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
  });
}

for (const [user, path, id, ready] of SCREENS) {
  test(`${id} ${path} has no WCAG A/AA violations`, async ({ page }) => {
    await login(page, user);
    await page.goto(path);
    // Scan the screen, not the boot: wait for the route's own title. Neither "load" nor "networkidle" proves the app has
    // rendered (under load networkidle fired before React had mounted anything, and axe then scanned the session loader).
    await expect(page.locator("main h1").first()).toBeVisible({ timeout: 30_000 });
    if (ready?.dialog) {
      const dialog = page.getByRole("dialog", { name: ready.dialog });
      await expect(dialog).toHaveAttribute("data-state", "open");
      await expect(dialog).toBeInViewport({ ratio: 1 }); // slide-in finished: the whole sheet is on screen
    }
    await page.waitForLoadState("networkidle");
    await settled(page); // no skeleton left, no animation running, DOM unchanged for 300 ms: measure the final state
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}]`)).toEqual([]);
  });
}
