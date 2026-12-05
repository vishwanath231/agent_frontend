// Automated acceptance against a real agent-backend on a TEST database (owner decision 05-Dec-2026: manual UAT waived).
// Opt-in, like live.chapter13.spec.ts: E2E_LIVE=1 E2E_PASSWORD=<demo password of that database> E2E_BASE_URL=<console URL>.
// Run it only against an API whose DATABASE_URL is the `_test` database reset by agent-backend/scripts/reset_test_database.py.
// It creates records there (requisition, RFQ, approvals, simulated mail); the backend sends nothing externally (simulator).
// Covers UAT-04-24/26/27/28 (SQ-0 review in the browser, SQ0/2) and runs axe on pages filled with real data.
import AxeBuilder from "@axe-core/playwright";
import { expect, request as pwRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import { login, settled, USERS } from "./helpers";

test.skip(!process.env.E2E_LIVE || !process.env.E2E_PASSWORD, "live run needs E2E_LIVE=1 and E2E_PASSWORD");

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const PW = process.env.E2E_PASSWORD ?? "";

type Sess = { ctx: APIRequestContext; csrf: string };
async function session(email: string): Promise<Sess> {
  const ctx = await pwRequest.newContext({ baseURL: BASE });
  const r = await ctx.post("/api/v1/auth/login", { data: { email, password: PW } });
  expect(r.ok(), await r.text()).toBeTruthy();
  return { ctx, csrf: ((await r.json()) as { csrf_token: string }).csrf_token };
}
const post = async (s: Sess, url: string, data: unknown) => {
  const r = await s.ctx.post(url, { data, headers: { "X-CSRF-Token": s.csrf } });
  expect(r.ok(), `${url}: ${r.status()} ${await r.text()}`).toBeTruthy();
  return r.json();
};
const get = async <T,>(s: Sess, url: string) => ((await (await s.ctx.get(url)).json()) as T);
async function poll<T>(fn: () => Promise<T | undefined | null | false>, what: string, timeoutMs = 90_000): Promise<T> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v as T;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
}
async function approve(s: Sess, id: string) {
  const a = await get<{ artifact_hash: string }>(s, `/api/v1/approvals/${id}`);
  await post(s, `/api/v1/approvals/${id}/decision`, { decision: "approve", artifact_hash: a.artifact_hash });
}
async function axe(page: Page) {
  await page.waitForLoadState("networkidle");
  await settled(page);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

/** A real backend keeps the session cookie, so /login would redirect past the form: sign out first. */
async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await login(page, email);
}

const offer = (rfq: string, lines: string[], sign: string) =>
  `Dear Purchase Team,\n\nRef: RFQ ${rfq}\n\nOur offer for Aluminium billet 6063-T6, as per your spec, mill test certificate will be provided.\n${lines.join("\n")}\n\nRegards,\n${sign}\n`;

test("SQ-0 in the browser: a discount quote is held, the recommendation is withheld, only supplier evidence resolves it", async ({ page }) => {
  test.setTimeout(420_000);
  const pe = await session(USERS.purchaseExec);
  const pm = await session(USERS.purchaseManager);

  // Set-up through the API (same calls the screens make): manual requisition -> RFQ -> AP-RFQ-SEND approved
  // One open requisition per item, plant and need-by date (IN-BR-06): each run uses its own date and reason, so the spec can
  // be re-run on the same test database.
  const run = Date.now();
  const needBy = new Date(Date.UTC(2027, 0, 4 + (Math.floor(run / 1000) % 300))).toISOString().slice(0, 10);
  const reason = `Acceptance: SQ-0 in the browser ${run}`;
  await post(pe, "/api/v1/procurement/requisitions", { item_id: "ALU-6063-BILLET", qty: "100", uom: "kg", need_by: needBy, reason });
  type Rfq = { id: string; pr_id: string; status: string; approval_id?: string; comparison_id?: string };
  const prs = await poll(async () => (await get<{ items: { id: string; lines?: unknown; need_by?: string; reason?: string }[] }>(pe, "/api/v1/procurement/requisitions?page_size=200")).items.find((p) => p.reason === reason), "the requisition");
  const rfq0 = await poll(async () => (await get<{ items: Rfq[] }>(pe, "/api/v1/procurement/rfqs?page_size=200")).items.find((r) => r.pr_id === prs.id), "the RFQ draft");
  const sub = (await post(pe, `/api/v1/procurement/rfqs/${rfq0.id}/submit-send`, {})) as { approval_id: string };
  await approve(pm, sub.approval_id);
  await poll(async () => (await get<Rfq>(pe, `/api/v1/procurement/rfqs/${rfq0.id}`)).status === "open", "the RFQ to be sent");

  // Supplier replies (simulated inbound mail): Nilgiri states a 2 % discount, Palar a plain offer
  const base = ["Quantity: 100 kg", "Unit price: 279.00 per kg", "Freight: 1500", "GST @18%: 5292", "Total: 34692"];
  const tail = ["Lead time: 7 days", "Payment terms: 30 days credit", "Valid till 23-Dec-2026"];
  await post(pe, "/api/v1/mail/inbound", { mailbox: "purchase", from_addr: "sales@nilgirialloys.example", subject: `Re: RFQ ${rfq0.id}`,
    body: offer(rfq0.id, [...base, "Special discount: 2% on unit price", ...tail], "Nilgiri Alloys"), attachments: [] });
  await post(pe, "/api/v1/mail/inbound", { mailbox: "purchase", from_addr: "quotes@palarmetals.example", subject: `Re: RFQ ${rfq0.id}`,
    body: offer(rfq0.id, ["Quantity: 100 kg", "Unit price: 272.00 per kg", "Freight: 3200", "GST @18%: 5472", "Total: 35872",
      "Lead time: 12 days", "Payment terms: 45 days credit", "Valid till 08-Jan-2027"], "Palar Metals"), attachments: [] });
  type Sq = { id: string; rfq_id: string; supplier_id: string; status: string };
  const nil = await poll(async () => (await get<{ items: Sq[] }>(pe, "/api/v1/procurement/supplier-quotations?page_size=200")).items.find((q) => q.rfq_id === rfq0.id && q.supplier_id === "SUP-011" && q.status === "conflict"), "the Nilgiri quote held for review");
  const rfq = await poll(async () => { const r = await get<Rfq>(pe, `/api/v1/procurement/rfqs/${rfq0.id}`); return r.comparison_id ? r : undefined; }, "the comparison");

  // UAT-04-26: comparison shows the held quote unranked and the server's reason for withholding the recommendation
  await signIn(page, USERS.purchaseManager);
  await page.goto(`/procurement/comparisons/${rfq.comparison_id}`);
  await expect(page.getByText(/recommendation withheld/i).first()).toBeVisible();
  await expect(page.getByText("No recommendation", { exact: true })).toBeVisible();
  await expect(page.getByText("Not eligible").first()).toBeVisible();
  await axe(page);

  // UAT-04-24 / 04-27: the review screen shows the SQ-0 reason; no resolution without evidence
  await signIn(page, USERS.purchaseExec);
  await page.goto(`/procurement/quotations/${nil.id}`);
  const panel = page.getByRole("region", { name: "Review reasons (SQ-0)" });
  await expect(panel.getByText("Discount or rebate stated").first()).toBeVisible();
  await expect(panel.getByText("Open", { exact: true })).toBeVisible();
  await axe(page);
  await panel.getByRole("checkbox").first().check();
  await panel.getByLabel(/What the evidence shows/).fill("net price confirmed in writing by the supplier");
  await panel.getByRole("button", { name: "Resolve with evidence" }).click();
  await expect(panel.getByRole("alert")).toContainText("Upload the supplier's corrected or clarifying document");

  // Evidence that does not state the corrected price is refused by the server
  await panel.getByLabel(/Net unit price/).fill("273.42");
  await panel.getByLabel(/Evidence document/).setInputFiles({ name: "nilgiri-wrong.txt", mimeType: "text/plain", buffer: Buffer.from("We confirm our offer.") });
  await panel.getByRole("button", { name: "Resolve with evidence" }).click();
  await expect(panel.getByRole("alert")).toContainText(/not found in the evidence/i);
  await expect.poll(async () => (await get<Sq>(pe, `/api/v1/procurement/supplier-quotations/${nil.id}`)).status).toBe("conflict");

  // The supplier's written clarification resolves it; the resolution and its evidence are shown. The revised tax and total are
  // entered too, so the quotation still adds up (the totals check is separate from SQ-0).
  await panel.getByLabel(/Tax amount/).fill("5230.00");
  await panel.getByLabel(/Quoted total/).fill("34072.00");
  await panel.getByLabel(/Evidence document/).setInputFiles({ name: "nilgiri-net-price.txt", mimeType: "text/plain",
    buffer: Buffer.from("Nilgiri Alloys - clarification\nNet unit price after the 2% special discount: 273.42 per kg\nGST: 5230.00\nRevised total: 34072.00\n") });
  await panel.getByRole("button", { name: "Resolve with evidence" }).click();
  await expect.poll(async () => (await get<Sq>(pe, `/api/v1/procurement/supplier-quotations/${nil.id}`)).status, { timeout: 30_000 }).toBe("accepted_for_comparison");
  await page.reload();
  const after = page.getByRole("region", { name: "Review reasons (SQ-0)" });
  await expect(after.getByText("Resolved with evidence")).toBeVisible();
  await expect(after.getByRole("link", { name: /Evidence: nilgiri-net-price.txt/ })).toBeVisible();

  // After a recompute the resolved quote is ranked again and a recommendation is made
  await post(pm, `/api/v1/procurement/comparisons/${rfq.comparison_id}/recompute`, {});
  const cmp = await get<{ recommended_supplier_id: string | null; rows: { supplier_id: string; total_score: string | null }[] }>(pm, `/api/v1/procurement/comparisons/${rfq.comparison_id}`);
  expect(cmp.rows.every((r) => r.total_score !== null)).toBeTruthy();
  expect(cmp.recommended_supplier_id).not.toBeNull();
  await pe.ctx.dispose();
  await pm.ctx.dispose();
});
