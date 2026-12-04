// Chapter 13 against a real agent-backend (development or demo environment ONLY). Opt-in:
//   E2E_LIVE=1 E2E_PASSWORD=<demo password from your environment> npm run test:e2e -- --project=live
// It creates records (an enquiry, quotation, approvals, simulated outbound mail) in the target database. The backend
// sends nothing externally in dev/test (mail simulator, fixture ERP). IDs are read from the API, never assumed.
// The supplier PDF/Excel replies, comparison scores and PO chain are covered by agent-backend
// tests/test_xwf01_scenario.py (fake clock) and by chapter13.mock.spec.ts in the console.
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { login as formLogin, USERS } from "./helpers";

/** A real backend keeps the session cookie, so /login would redirect past the form: sign out first. */
async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await formLogin(page, email);
}

test.skip(!process.env.E2E_LIVE || !process.env.E2E_PASSWORD, "live run needs E2E_LIVE=1 and E2E_PASSWORD");

async function poll<T>(fn: () => Promise<T | undefined | null | false>, what: string, timeoutMs = 120_000): Promise<T> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v as T;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
const getJson = async <T,>(r: APIRequestContext, url: string) => {
  const res = await r.get(url);
  return res.ok() ? ((await res.json()) as T) : undefined;
};

async function deliverFixture(page: Page, label: RegExp, vars: { rfq?: string } = {}) {
  await page.goto("/platform/mail-simulator");
  if (vars.rfq) await page.getByLabel("RFQ number").fill(vars.rfq);
  await page.getByRole("button", { name: label }).click();
  await page.getByRole("button", { name: /^Deliver to/ }).click();
}

test("Chapter 13 live: enquiry → governed quotation send → RFQ → supplier reply", async ({ page }) => {
  test.setTimeout(600_000);
  type Enq = { id: string; subject?: string; created_at: string; quotation?: { id: string; approval_id?: string } | null };

  // X-01 enquiry arrives through the mail simulator (dev only), and AG-02 processes it
  await login(page, USERS.salesExec);
  const before = new Set(((await getJson<{ items: Enq[] }>(page.request, "/api/v1/sales/enquiries?page_size=200"))?.items ?? []).map((e) => e.id));
  await deliverFixture(page, /Customer enquiry: 500 motor housings/);
  const enq = await poll(async () => (await getJson<{ items: Enq[] }>(page.request, "/api/v1/sales/enquiries?page_size=200"))?.items.find((e) => !before.has(e.id)), "a new enquiry");
  const detail = await poll(async () => {
    const d = await getJson<Enq>(page.request, `/api/v1/sales/enquiries/${enq.id}`);
    return d?.quotation?.id ? d : undefined;
  }, "the draft quotation", 300_000);

  await page.goto(`/sales/enquiries/${enq.id}`);
  await expect(page.getByRole("heading", { name: new RegExp(enq.id) })).toBeVisible();
  await expect(page.getByText("Simulated").first()).toBeVisible();

  // AP-QUO-SEND: the requester cannot decide; the Sales Head decides, bound to the hash
  const q = await poll(async () => {
    const x = await getJson<{ id: string; status: string; approval_id?: string }>(page.request, `/api/v1/sales/quotations/${detail.quotation!.id}`);
    return x?.approval_id ? x : undefined;
  }, "the quotation approval");
  await page.goto(`/platform/approvals/${q.approval_id}`);
  await expect(page.getByRole("button", { name: /^Approve$/ })).toHaveCount(0);

  await login(page, USERS.salesHead);
  await page.goto(`/platform/approvals/${q.approval_id}`);
  const bar = page.getByRole("region", { name: "Decision", exact: true });
  await bar.getByRole("button", { name: /Approve/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await poll(async () => (await getJson<{ status: string }>(page.request, `/api/v1/sales/quotations/${q.id}`))?.status === "sent", "the quotation to be sent");

  // Procurement: the RFQ for the raw-material shortage exists; send needs AP-RFQ-SEND
  await login(page, USERS.purchaseExec);
  type Rfq = { id: string; status: string; created_at: string };
  const rfq = await poll(async () => {
    const xs = (await getJson<{ items: Rfq[] }>(page.request, "/api/v1/procurement/rfqs?page_size=200"))?.items ?? [];
    return xs.filter((r) => r.created_at >= enq.created_at).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  }, "the RFQ", 300_000);
  await page.goto(`/procurement/rfqs/${rfq.id}`);
  await expect(page.getByRole("heading", { name: new RegExp(rfq.id) })).toBeVisible();
  if (rfq.status === "draft") {
    await page.getByRole("button", { name: /Submit for send approval/ }).click();
    await page.getByRole("alertdialog").getByRole("button").last().click();
    const pending = await poll(async () => (await getJson<{ approval_id?: string; status: string }>(page.request, `/api/v1/procurement/rfqs/${rfq.id}`))?.approval_id, "the RFQ approval");
    await login(page, USERS.purchaseManager);
    await page.goto(`/platform/approvals/${pending}`);
    await page.getByRole("region", { name: "Decision", exact: true }).getByRole("button", { name: /Approve/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
    await poll(async () => ["open", "sent"].includes((await getJson<{ status: string }>(page.request, `/api/v1/procurement/rfqs/${rfq.id}`))?.status ?? ""), "the RFQ to be sent");
  }

  // Supplier reply in the email body (SUP-044) is parsed into a supplier quotation shown for review
  await login(page, USERS.purchaseExec);
  await deliverFixture(page, /Konkan Non-Ferrous \(SUP-044\)/, { rfq: rfq.id });
  const sq = await poll(async () => {
    const xs = (await getJson<{ items: { id: string; rfq_id: string; supplier_id: string }[] }>(page.request, "/api/v1/procurement/supplier-quotations?page_size=200"))?.items ?? [];
    return xs.find((x) => x.rfq_id === rfq.id && x.supplier_id === "SUP-044");
  }, "the parsed supplier quotation", 300_000);
  await page.goto(`/procurement/quotations/${sq.id}`);
  await expect(page.getByText(sq.id).first()).toBeVisible();
});
