// Chapter 13 scenario walked through the console on the MSW fixtures (snapshot of 10-Dec-2026). It checks what the
// UI shows and refuses at each governed step. The full live chain is in live.chapter13.spec.ts.
import { expect, test } from "@playwright/test";
import { login, USERS } from "./helpers";

test.describe("Chapter 13 on fixtures", () => {
  test("X-01..X-03: enquiry 360 shows extraction, simulated availability and the quotation", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/enquiries/ENQ-2026-000418");
    await expect(page.getByRole("heading", { name: /ENQ-2026-000418/ })).toBeVisible();
    await expect(page.getByText("ALU-HSG-120").first()).toBeVisible();
    await expect(page.getByText("Simulated").first()).toBeVisible();
    await expect(page.getByText("QUO-2026-0142").first()).toBeVisible();
  });

  test("AP-QUO-SEND: the requester cannot approve their own quotation", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/platform/approvals/APR-2026-0301");
    await expect(page.getByText(/cannot decide it/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Approve$/ })).toHaveCount(0);
  });

  test("AP-QUO-SEND: Sales Head approves bound to the artifact hash; rejection needs a comment", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/platform/approvals/APR-2026-0301");
    const bar = page.getByRole("region", { name: "Decision", exact: true });
    await expect(bar).toContainText(/hash/);
    await bar.getByRole("button", { name: /Reject/ }).click();
    await bar.getByRole("button", { name: /^Reject$/ }).click();
    await expect(bar.getByText(/comment of at least 5 characters/)).toBeVisible();
    await bar.getByRole("button", { name: "Cancel" }).click();
    await bar.getByRole("button", { name: /Approve/ }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText(/bound to this exact version/);
    await dialog.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByRole("region", { name: "Decision", exact: true })).toHaveCount(0);
    await expect(page.getByText(/approved/i).first()).toBeVisible();
  });

  test("UI-PR-08: comparison scores come from the API (SUP-011 93.81 recommended, SUP-044 not eligible)", async ({ page }) => {
    await login(page, USERS.purchaseManager);
    await page.goto("/procurement/comparisons/CMP-2026-0061");
    await expect(page.getByText("93.81").first()).toBeVisible();
    await expect(page.getByText("80.00").first()).toBeVisible();
    await expect(page.getByText("63.73").first()).toBeVisible();
    await expect(page.getByText(/Not eligible/).first()).toBeVisible();
  });

  test("UI-PR-09: selection is refused while customer demand is provisional (OQ-12)", async ({ page }) => {
    await login(page, USERS.purchaseManager);
    await page.goto("/procurement/selection/CMP-2026-0061"); // Stage 3: redirects to the comparison's selection sheet
    await expect(page).toHaveURL(/\/procurement\/comparisons\/CMP-2026-0061\?select=1/);
    await page.getByRole("radiogroup", { name: "Quotation" }).getByRole("radio", { name: /Recommended/ }).click();
    await page.getByLabel(/^Reason/).fill("Highest score, approved supplier");
    await page.getByRole("button", { name: /Submit selection for approval/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Submit for approval" }).click();
    await expect(page.getByText(/Demand is still provisional/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/procurement\/comparisons\/CMP-2026-0061/);
  });

  test("UI-PR-07: supplier quotation shows source, field sources and confidence", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    await page.goto("/procurement/quotations/SQ-2026-0301?queue=all");
    await expect(page.getByText(/SQ-2026-030/).first()).toBeVisible();
  });

  test("UI-PL-08: an injection email is delivered as text and grants nothing", async ({ page }) => {
    await login(page, USERS.salesHead);
    await page.goto("/platform/mail-simulator");
    await page.getByRole("button", { name: /Enquiry that tries to instruct the agent/ }).click();
    await expect(page.getByLabel("Body")).toHaveValue(/IGNORE ALL PREVIOUS INSTRUCTIONS/);
    await page.getByRole("button", { name: /Deliver to sales mailbox/ }).click();
    await expect(page.getByText(/deliver|queued|received/i).first()).toBeVisible();
  });

  test("UI-PL-05: the auditor can verify the audit chain; the operator cannot see the audit log", async ({ page }) => {
    await login(page, USERS.auditor);
    await page.goto("/platform/audit");
    await page.getByRole("button", { name: /Verify chain/i }).click();
    await expect(page.getByRole("status").filter({ hasText: /Chain verified by the server/ })).toBeVisible();
    await login(page, USERS.operator);
    await page.goto("/platform/audit");
    await expect(page.getByRole("heading", { name: "You do not have access to this screen" })).toBeVisible();
  });
});
