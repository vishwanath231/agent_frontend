// S-2 / S-3 (review findings F-01, F-02): approval-gated customer and supplier follow-ups, walked through the console on
// the MSW fixtures. Simulator only: nothing leaves the browser (the mock "sends" into its in-memory outbox). The mock
// mirrors the backend rules; the backend tests (tests/test_followup_authorisation.py, tests/test_supplier_followups.py)
// are the authority for the rules themselves.
import { expect, test, type Page } from "@playwright/test";
import { api, login, USERS } from "./helpers";

const FUP = "FUP-2026-0011";
const SFU = "SFU-2026-0001";
type Fup = { status: string; approval_id: string | null; content_hash: string; content_version: number; row_version: number };
type Apr = { status: string; actionable: boolean; artifact_hash: string };
type Auth = { approvals: { status: string; content_version: number; decisions: { decision: string; by: string; basis?: string }[] }[]; executions: { status: string; attempts: number }[]; history: { action: string }[] };
type Msgs = { items: { linked_entity_id: string | null; direction: string; subject: string }[] };

const fup = async (page: Page) => (await api<Fup>(page, "GET", `/api/v1/sales/followups/${FUP}`)).body;
const sfu = async (page: Page) => (await api<Fup>(page, "GET", `/api/v1/procurement/supplier-followups/${SFU}`)).body;
const outbound = async (page: Page, mailbox: string, entity: string) =>
  (await api<Msgs>(page, "GET", `/api/v1/mail/messages?mailbox=${mailbox}&direction=out`)).body.items.filter((m) => m.linked_entity_id === entity);

async function approveInUi(page: Page, approvalId: string) {
  await page.goto(`/platform/approvals/${approvalId}`);
  const bar = page.getByRole("region", { name: "Decision", exact: true });
  await bar.getByRole("button", { name: /Approve/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  // The modal hides the page from the accessibility tree, so wait for the recorded decision, not for the bar.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect.poll(async () => (await api<Apr>(page, "GET", `/api/v1/approvals/${approvalId}`)).body.status).toBe("approved");
  await expect(page.getByRole("region", { name: "Decision", exact: true })).toHaveCount(0);
}

/** Owner requests AP-FUP-SEND and approves it themself (AG-02 §7.4 + communication policy), through the API. */
async function approvedFollowup(page: Page) {
  await login(page, USERS.salesExec);
  const r = await api<{ approval_id: string; artifact_hash: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/request-approval`);
  expect(r.status).toBe(201);
  const d = await api(page, "POST", `/api/v1/approvals/${r.body.approval_id}/decision`, { decision: "approve", artifact_hash: r.body.artifact_hash });
  expect(d.status).toBe(200);
  return r.body.approval_id;
}

test.describe("S-2 customer follow-up lifecycle", () => {
  test("draft -> edit -> request approval -> owner approves -> send once; authorisation record and thread history", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto(`/sales/communications?id=${FUP}`); // Stage 3 legacy link: resolves to the quotation's Follow-ups tab
    await expect(page).toHaveURL(/\/sales\/quotations\/QUO-[\d-]+\?tab=followups&fup=FUP-2026-0011/);
    await expect(page.getByRole("tabpanel").getByText("priya.raman@kaverimotion.example").first()).toBeVisible(); // the hidden Quote tab stays mounted
    const body = page.getByLabel("Message");
    await body.fill(`${await body.inputValue()}\nWe can also share the inspection plan on request.`);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved (version 2)")).toBeVisible();

    await page.getByRole("button", { name: "Request approval" }).click();
    await expect(page.getByText(/Approval APR-.* requested/)).toBeVisible();
    const { approval_id } = await fup(page);
    expect(approval_id).toBeTruthy();

    await approveInUi(page, approval_id!);
    await expect(page.getByText(/approved/i).first()).toBeVisible();

    await page.goto(`/sales/followups/${FUP}`);
    await page.getByRole("button", { name: "Send approved follow-up" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("priya.raman@kaverimotion.example");
    await dialog.getByRole("button", { name: "Send follow-up" }).click();
    await expect(page.getByText("Follow-up sent through the execution service")).toBeVisible();
    expect((await fup(page)).status).toBe("sent");

    // Authorisation record: who approved which version, on what basis, one send.
    await page.goto(`/sales/followups/${FUP}`);
    const rec = page.getByRole("region", { name: "Approvals" });
    await expect(rec).toContainText(approval_id!);
    await expect(rec).toContainText(/Approve by USR-SE-03/);
    await expect(rec).toContainText(/Requester/);
    await expect(page.getByRole("region", { name: "Send attempts" })).toContainText(/Sent/i);
    const auth = (await api<Auth>(page, "GET", `/api/v1/sales/followups/${FUP}/authorisation`)).body;
    expect(auth.approvals[0].content_version).toBe(2);
    expect(auth.executions).toHaveLength(1);
    expect(auth.history.map((h) => h.action)).toEqual(expect.arrayContaining(["followup.edited", "approval.requested", "followup.sent"]));

    // Communication history: the follow-up is in the quotation thread, once.
    await page.goto("/platform/mail/threads/THR-2026-0002");
    await expect(page.getByText(/inspection plan on request/).first()).toBeVisible();
    expect(await outbound(page, "sales", FUP)).toHaveLength(1);
  });

  test("Sales Head approves another salesperson's follow-up; a different sales executive cannot", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto(`/sales/followups/${FUP}`);
    await page.getByRole("button", { name: "Request approval" }).click();
    await expect(page.getByText(/Approval APR-.* requested/)).toBeVisible();
    const { approval_id, content_hash } = await fup(page);

    await login(page, USERS.salesExec2);
    await page.goto(`/platform/approvals/${approval_id}`);
    await expect(page.getByText(/cannot decide it/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Approve$/ })).toHaveCount(0);
    const refused = await api(page, "POST", `/api/v1/approvals/${approval_id}/decision`, { decision: "approve", artifact_hash: content_hash });
    expect(refused.status).toBe(403);

    await login(page, USERS.salesHead);
    await approveInUi(page, approval_id!);
    const a = (await api<Apr>(page, "GET", `/api/v1/approvals/${approval_id}`)).body;
    expect(a.status).toBe("approved");
    expect((await fup(page)).status).toBe("approved");
  });
});

test.describe("S-3 supplier follow-up lifecycle", () => {
  test("reminder: review, edit, request; requester cannot approve (separation of duties); manager approves; send once in the RFQ thread", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    await page.goto(`/procurement/communications?tab=followups&fup=${SFU}`); // Stage 3 legacy link: resolves to the RFQ's Reminders tab
    await expect(page).toHaveURL(/\/procurement\/rfqs\/RFQ-[\d-]+\?tab=reminders&fup=SFU-2026-0001/);
    await expect(page.getByText("sales@nilgirialloys.example").first()).toBeVisible();
    const subject = page.getByLabel("Subject");
    await subject.fill(`${await subject.inputValue()} (reminder 1)`);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved (version 2)")).toBeVisible();
    await page.getByRole("button", { name: "Request approval" }).click();
    await expect(page.getByText(/Approval APR-.* requested/)).toBeVisible();
    const { approval_id, content_hash } = await sfu(page);

    // Separation of duties: the purchase executive who requested it cannot decide it.
    await page.goto(`/platform/approvals/${approval_id}`);
    await expect(page.getByText(/cannot decide it/i)).toBeVisible();
    const self = await api<{ code: string }>(page, "POST", `/api/v1/approvals/${approval_id}/decision`, { decision: "approve", artifact_hash: content_hash });
    expect(self.status).toBe(403);
    expect(self.body.code).toBe("SELF_APPROVAL");

    // Roles without approval rights: a sales head cannot decide a supplier communication.
    await login(page, USERS.salesHead);
    expect((await api(page, "POST", `/api/v1/approvals/${approval_id}/decision`, { decision: "approve", artifact_hash: content_hash })).status).toBe(403);

    await login(page, USERS.purchaseManager);
    await approveInUi(page, approval_id!);

    await login(page, USERS.purchaseExec);
    await page.goto(`/procurement/supplier-followups/${SFU}`);
    await page.getByRole("button", { name: "Send approved follow-up" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send follow-up" }).click();
    await expect(page.getByText("Supplier follow-up sent through the execution service")).toBeVisible();
    const again = await api<{ duplicate: boolean }>(page, "POST", `/api/v1/procurement/supplier-followups/${SFU}/send`, { artifact_hash: (await sfu(page)).content_hash });
    expect(again.body.duplicate).toBe(true);
    const sent = await outbound(page, "purchase", SFU);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toContain("(reminder 1)");
    const auth = (await api<Auth>(page, "GET", `/api/v1/procurement/supplier-followups/${SFU}/authorisation`)).body;
    expect(auth.approvals[0].decisions.find((d) => d.decision === "approve")?.by).toBe("USR-PM-01");
    await page.reload();
    await expect(page.getByRole("region", { name: "Approvals" })).toContainText(/Approve by USR-PM-01/);
  });

  test("roles without procurement.write see no actions and cannot send", async ({ page }) => {
    await login(page, USERS.auditor);
    await page.goto(`/procurement/supplier-followups/${SFU}`);
    await expect(page.getByText("sales@nilgirialloys.example").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Request approval|Send approved/ })).toHaveCount(0);
    expect((await api(page, "POST", `/api/v1/procurement/supplier-followups/${SFU}/send`, {})).status).toBe(403);
  });
});

test.describe("Follow-up negative cases", () => {
  test("no send without approval; no send by a role without sales.write", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto(`/sales/followups/${FUP}`);
    await expect(page.getByLabel("Message")).toBeEnabled();
    await expect(page.getByRole("button", { name: "Send approved follow-up" })).toHaveCount(0);
    const r = await api<{ code: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/send`, {});
    expect(r.status).toBe(409);
    expect(r.body.code).toBe("APPROVAL_REQUIRED");

    await login(page, USERS.finance);
    await page.goto(`/sales/followups/${FUP}`);
    await expect(page.getByRole("tabpanel").getByText("priya.raman@kaverimotion.example").first()).toBeVisible(); // the hidden Quote tab stays mounted
    await expect(page.getByRole("button", { name: /Request approval|Send approved|Save draft/ })).toHaveCount(0);
    expect((await api(page, "POST", `/api/v1/sales/followups/${FUP}/send`, {})).status).toBe(403);
  });

  test("edit after approval needs a new approval; the old approval cannot send the new text", async ({ page }) => {
    await approvedFollowup(page);
    await page.goto(`/sales/followups/${FUP}`);
    await expect(page.getByRole("button", { name: "Send approved follow-up" })).toBeVisible();
    await page.getByLabel("Message").fill("Dear Ms Raman,\n\nA changed message after approval.\n\nSales team");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved (version 2)")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send approved follow-up" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Request approval" })).toBeVisible();
    const r = await api<{ code: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/send`, {});
    expect(r.body.code).toBe("APPROVAL_REQUIRED");
    expect(await outbound(page, "sales", FUP)).toHaveLength(0);
  });

  test("stale version: editing supersedes the pending approval; old hash and old row_version are refused", async ({ page }) => {
    await login(page, USERS.salesExec);
    const req = await api<{ approval_id: string; artifact_hash: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/request-approval`);
    const before = await fup(page);
    const saved = await api(page, "PUT", `/api/v1/sales/followups/${FUP}/draft`, { subject: "Re: Quotation QUO-2026-0131", body: "Changed while pending." }, { "If-Match": String(before.row_version) });
    expect(saved.status).toBe(200);
    const stale = await api<{ code: string }>(page, "PUT", `/api/v1/sales/followups/${FUP}/draft`, { subject: "x", body: "y" }, { "If-Match": String(before.row_version) });
    expect(stale.status).toBe(412);

    await login(page, USERS.salesHead);
    await page.goto(`/platform/approvals/${req.body.approval_id}`);
    await expect(page.getByText(/cancelled/i).first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Decision", exact: true })).toHaveCount(0);
    const d = await api<{ code: string }>(page, "POST", `/api/v1/approvals/${req.body.approval_id}/decision`, { decision: "approve", artifact_hash: req.body.artifact_hash });
    expect(d.status).toBe(409);
    expect((await fup(page)).status).toBe("drafted");
  });

  test("cancelled follow-up is read-only and cannot be sent or edited", async ({ page }) => {
    await login(page, USERS.salesExec);
    await page.goto("/sales/followups/FUP-2026-0009");
    await expect(page.getByLabel("Subject")).toHaveValue("Re: Quotation QUO-2026-0124");
    await expect(page.getByLabel("Message")).toBeDisabled();
    await expect(page.getByRole("button", { name: /Send approved|Request approval/ })).toHaveCount(0);
    const s = await api<{ code: string }>(page, "POST", "/api/v1/sales/followups/FUP-2026-0009/send", {});
    expect(s.status).toBe(409);
    expect(s.body.code).toBe("ILLEGAL_TRANSITION");
  });

  test("customer reply before send closes the approved follow-up; nothing is sent", async ({ page }) => {
    await approvedFollowup(page);
    const r = await api(page, "POST", "/api/v1/mail/inbound", { mailbox: "sales", from_addr: "priya.raman@kaverimotion.example", subject: "Re: Quotation QUO-2026-0131", body: "We will confirm next week.", in_reply_to: "<quo-0131@company.example>" });
    expect(r.status).toBe(201);
    expect((await fup(page)).status).toBe("skipped");
    const s = await api<{ code: string }>(page, "POST", `/api/v1/sales/followups/${FUP}/send`, {});
    expect(s.status).toBe(409);
    expect(await outbound(page, "sales", FUP)).toHaveLength(0);
    await page.goto(`/sales/followups/${FUP}`);
    await expect(page.getByText(/Skipped/).first()).toBeVisible();
  });

  test("supplier reply before send cancels the reminder and its pending approval", async ({ page }) => {
    await login(page, USERS.purchaseExec);
    const req = await api<{ approval_id: string }>(page, "POST", `/api/v1/procurement/supplier-followups/${SFU}/request-approval`);
    await api(page, "POST", "/api/v1/mail/inbound", { mailbox: "purchase", from_addr: "sales@nilgirialloys.example", subject: "Re: RFQ RFQ-2026-0124", body: "Quote attached.", in_reply_to: null });
    expect((await sfu(page)).status).toBe("cancelled");
    expect((await api<Apr>(page, "GET", `/api/v1/approvals/${req.body.approval_id}`)).body.status).toBe("cancelled");
    expect((await api(page, "POST", `/api/v1/procurement/supplier-followups/${SFU}/send`, {})).status).toBe(409);
    expect(await outbound(page, "purchase", SFU)).toHaveLength(0);
  });

  test("failed send keeps the approval; retry sends exactly once", async ({ page }) => {
    await login(page, USERS.admin);
    expect((await api(page, "PUT", "/api/v1/policies/fault_injection", { value: { mail_send_fail: 1, peer_unavailable: [] } })).status).toBe(200);
    await approvedFollowup(page);
    await page.goto(`/sales/followups/${FUP}`);
    await page.getByRole("button", { name: "Send approved follow-up" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send follow-up" }).click();
    await expect(page.getByText(/last send attempt failed/)).toBeVisible();
    expect((await fup(page)).status).toBe("failed");
    expect(await outbound(page, "sales", FUP)).toHaveLength(0);

    await page.getByRole("button", { name: "Send approved follow-up" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Send follow-up" }).click();
    await expect(page.getByText("Follow-up sent through the execution service")).toBeVisible();
    expect(await outbound(page, "sales", FUP)).toHaveLength(1);
    const auth = (await api<Auth>(page, "GET", `/api/v1/sales/followups/${FUP}/authorisation`)).body;
    expect(auth.executions).toEqual([expect.objectContaining({ status: "sent", attempts: 2 })]);
    expect(auth.approvals).toHaveLength(1);
  });
});

// ADR-025 (project-owner decision): the administrator holds every permission and may decide its own requests, also where
// the policy refuses the requester (AP-SUP-FUP-SEND). The record names the administrator, not the band role.
test.describe("administrator", () => {
  test("requests a supplier reminder approval and approves its own request in the console", async ({ page }) => {
    await login(page, USERS.admin);
    const req = await api<{ approval_id: string }>(page, "POST", `/api/v1/procurement/supplier-followups/${SFU}/request-approval`);
    expect(req.status).toBe(201);
    expect((await api<Apr>(page, "GET", `/api/v1/approvals/${req.body.approval_id}`)).body.actionable).toBe(true);
    await approveInUi(page, req.body.approval_id);
    const auth = (await api<Auth>(page, "GET", `/api/v1/procurement/supplier-followups/${SFU}/authorisation`)).body;
    expect(auth.approvals.at(-1)!.decisions.at(-1)).toEqual(expect.objectContaining({ by: "USR-AD-01", basis: "admin" }));
  });
});
