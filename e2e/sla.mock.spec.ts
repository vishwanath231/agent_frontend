// Stage 2 SLA display (P-05 §6 "SLA clock visible. Escalation banner if overdue"; WF-01 §2.4 segments). MSW fixtures:
// the clock states come from the API; backend tests/test_sla.py are the authority for deadlines and notifications.
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

test.describe("Stage 2 SLA clocks", () => {
  test("approval queue and detail show the overdue SLA with an escalation banner and a separate expiry column", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/platform/approvals?tab=pending");
    await expect(page.getByText(/1 approval has passed the SLA \(APR-2026-0301\)/)).toBeVisible();
    const row = page.getByRole("row", { name: /APR-2026-0301/ });
    await expect(row.getByText(/^Overdue /)).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Expires in/ })).toBeVisible();

    await page.goto("/platform/approvals/APR-2026-0301");
    await expect(page.getByText("Approval: Overdue", { exact: false })).toBeVisible();
    await expect(page.getByText(/This approval passed its SLA .* no working-hours calendar is configured/)).toBeVisible();
  });

  test("enquiry inbox and Enquiry 360 show the quotation-pack SLA", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/enquiries");
    await expect(page.getByRole("row", { name: /ENQ-2026-000418/ }).getByText("Met")).toBeVisible();
    await page.goto("/sales/enquiries/ENQ-2026-000418");
    await expect(page.getByText("Quotation pack: Met")).toBeVisible();
  });

  test("platform admin sees the SLA policy as an operational, versioned policy", async ({ page }) => {
    await login(page, USERS.admin);
    await page.goto("/platform/admin?tab=policies");
    await page.getByRole("tab", { name: "Operational" }).click();
    const sla = page.getByLabel("sla policy JSON");
    await expect(sla).toBeEditable();
    await expect(sla).toHaveValue(/"business_calendar": null/);
  });
});
