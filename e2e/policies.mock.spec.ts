// S-5 policy management on UI-PL-06 (MSW fixtures). The backend tests (tests/test_policy_management.py) are the
// authority for the rules; this checks the console asks for the right inputs and shows versions and permissions.
import { expect, test } from "@playwright/test";
import { api, login, USERS } from "./helpers";


test.describe("S-5 policies workspace", () => {
  test("platform admin: approval and financial policies are read-only; operational policies are editable with a reason", async ({ page }) => {
    await login(page, USERS.admin);
    await page.goto("/platform/admin?tab=policies");
    await expect(page.getByText(/Approval and financial policies are changed by Finance or Management/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Save approval_bands" })).toHaveCount(0);
    await expect(page.getByLabel("B1 upper limit (INR, incl. GST)")).toBeDisabled();
    // ADR-022: seeing every module does not include the margin floor or financial-policy writes.
    await page.getByRole("tab", { name: "Margin and validity" }).click();
    await expect(page.getByLabel("Minimum margin (%)")).toHaveAttribute("placeholder", "Hidden");
    const denied = await api(page, "PUT", "/api/v1/policies/approval_bands", { value: { B1_max: "1", B2_max: "2" }, reason: "x", sign_off_ref: "y" }, { "If-Match": "1" });
    expect(denied.status).toBe(403);

    await page.getByRole("tab", { name: "Operational" }).click();
    const sw = page.getByLabel("send_window policy JSON");
    await sw.fill(JSON.stringify({ enforce: false, days: "Mon-Sat", start: 9, end: 18 }, null, 2));
    await page.getByRole("button", { name: "Save send_window" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByLabel(/Sign-off reference/)).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Save version" })).toBeDisabled();
    await dialog.getByLabel(/Reason for the change/).fill("Operations hours agreed");
    await dialog.getByRole("button", { name: "Save version" }).click();
    await expect(page.getByText("send_window is now version 2")).toBeVisible();
  });

  test("finance: new band version needs a reason and a sign-off; history shows the change", async ({ page }) => {
    await login(page, USERS.finance);
    await page.goto("/platform/admin?tab=policies");
    const b1 = page.getByLabel("B1 upper limit (INR, incl. GST)");
    await b1.fill("2000000");
    await expect(page.getByText("B1 limit must be below the B2 limit.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save approval_bands" })).toBeDisabled();
    await b1.fill("50000");
    await page.getByRole("button", { name: "Save approval_bands" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("B1_max");
    await dialog.getByLabel(/Reason for the change/).fill("Q4 band review");
    await expect(dialog.getByRole("button", { name: "Save version" })).toBeDisabled();
    await dialog.getByLabel(/Sign-off reference/).fill("FIN-SO-2026-014");
    await dialog.getByRole("button", { name: "Save version" }).click();
    await expect(page.getByText("approval_bands is now version 2")).toBeVisible();

    await page.getByRole("tab", { name: "History" }).click();
    const versions = page.getByRole("list", { name: "Versions" });
    await expect(versions).toContainText("Version 2");
    await expect(versions).toContainText("Q4 band review");
    await expect(versions).toContainText("FIN-SO-2026-014");
    await expect(versions).toContainText('"25000"');
    await expect(versions).toContainText('"50000"');
  });

  test("finance: a future effective time schedules the version; the value in force does not change yet", async ({ page }) => {
    await login(page, USERS.finance);
    await page.goto("/platform/admin?tab=policies");
    await page.getByRole("tab", { name: "Margin and validity" }).click();
    await page.getByLabel("Validity (days)").fill("21");
    await page.getByRole("button", { name: "Save quotation" }).click();
    const dialog = page.getByRole("alertdialog");
    await dialog.getByLabel(/Reason for the change/).fill("New validity from January");
    await dialog.getByLabel(/Sign-off reference/).fill("SPONSOR-2026-31");
    await dialog.getByLabel(/Effective from/).fill("2027-01-01T00:00");
    await dialog.getByRole("button", { name: "Schedule version" }).click();
    await expect(page.getByText("Version 2 of quotation scheduled")).toBeVisible();
    await expect(page.getByText(/Version 2 is scheduled for 01-Jan-2027/)).toBeVisible();
    await expect(page.getByLabel("Validity (days)")).toHaveValue("15");
  });

  test("operator: margin floor hidden; stale If-Match and unauthorised writes refused", async ({ page }) => {
    await login(page, USERS.operator);
    await page.goto("/platform/admin?tab=policies");
    await page.getByRole("tab", { name: "Margin and validity" }).click();
    await expect(page.getByLabel("Minimum margin (%)")).toHaveAttribute("placeholder", "Hidden");
    await expect(page.getByText(/Some values are hidden for your role/)).toBeVisible();
    const denied = await api(page, "PUT", "/api/v1/policies/approval_bands", { value: { B1_max: "1", B2_max: "2" }, reason: "x", sign_off_ref: "y" }, { "If-Match": "1" });
    expect(denied.status).toBe(403);

    await login(page, USERS.finance);
    const stale = await api(page, "PUT", "/api/v1/policies/approval_bands", { value: { B1_max: "30000", B2_max: "1000000" }, reason: "review", sign_off_ref: "FIN-1" }, { "If-Match": "99" });
    expect(stale.status).toBe(412);
    const noSign = await api<{ code: string }>(page, "PUT", "/api/v1/policies/approval_bands", { value: { B1_max: "30000", B2_max: "1000000" }, reason: "review" }, { "If-Match": "1" });
    expect(noSign.body.code).toBe("SIGN_OFF_REQUIRED");
  });
});
