// Stage 2 send window (S-8; P-01 §11 "External emails send only in configured send windows unless approver overrides").
// MSW fixtures with a fixed browser clock: Monday 07-Dec-2026 20:30 IST, outside the OQ-17 default window
// (Mon-Sat 09:00-19:00 IST). Enforcement is switched on through the policy API, as Operations would. Simulator only.
// The backend tests (tests/test_send_window.py) are the authority, including the scheduled resend at the opening.
import { expect, test, type Page } from "@playwright/test";
import { api, login, USERS } from "./helpers";

const FUP = "FUP-2026-0011";
type Policy = { value: Record<string, unknown>; row_version: number };

async function enforceWindow(page: Page) {
  await login(page, USERS.admin);
  const p = (await api<Record<string, Policy>>(page, "GET", "/api/v1/policies")).body.send_window;
  const r = await api(page, "PUT", "/api/v1/policies/send_window", { value: { ...p.value, enforce: true }, reason: "Operations: enforce P-01 §11" }, { "If-Match": String(p.row_version) });
  expect(r.status).toBe(200);
}

test.describe("Stage 2 send window", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-07T15:00:00Z"));
  });

  test("an approved follow-up sent after hours is deferred; the requester cannot override; an approver releases it with a reason", async ({ page }) => {
    await enforceWindow(page);
    await login(page, USERS.salesExec);
    const req = await api<{ approval_id: string; artifact_hash: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/request-approval`);
    expect(req.status).toBe(201);
    const aprId = req.body.approval_id;
    expect((await api(page, "POST", `/api/v1/approvals/${aprId}/decision`, { decision: "approve", artifact_hash: req.body.artifact_hash })).status).toBe(200);

    const sent = await api<{ deferred: boolean; not_before: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/send`, {});
    expect(sent.status).toBe(202);
    expect(sent.body.deferred).toBe(true);
    expect(sent.body.not_before).toBe("2026-12-08T03:30:00.000Z"); // Tue 09:00 IST
    expect((await api<{ status: string }>(page, "GET", `/api/v1/sales/followups/${FUP}`)).body.status).toBe("approved");

    await page.goto(`/platform/approvals/${aprId}`);
    await expect(page.getByText(/Send deferred: outside the configured send window/)).toBeVisible();
    await expect(page.getByText(/08-Dec-2026 09:00 IST/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send now (approver override)" })).toHaveCount(0); // requester
    expect((await api(page, "POST", `/api/v1/approvals/${aprId}/send-window-override`, { reason: "please send tonight" })).status).toBe(403);

    await login(page, USERS.salesHead);
    await page.goto(`/platform/approvals/${aprId}`);
    await page.getByRole("button", { name: "Send now (approver override)" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("button", { name: "Send now" })).toBeDisabled();
    await dialog.getByLabel(/Reason for sending outside the window/).fill("Customer board meets at 07:00");
    await dialog.getByRole("button", { name: "Send now" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect.poll(async () => (await api<{ status: string }>(page, "GET", `/api/v1/sales/followups/${FUP}`)).body.status).toBe("sent");
  });
});
