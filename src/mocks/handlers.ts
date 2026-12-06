/**
 * MSW request handlers - an in-memory stand-in for the agent-backend API, for UI development without a backend.
 * Enabled ONLY by VITE_ENABLE_MOCKS=true in a dev build (never in production builds). It imitates the contract
 * (paths, problem+json errors, permission checks, approval rules) closely enough to exercise every screen, but it is
 * NOT the authority: real authorization, approvals and business rules live in agent-backend.
 */
import { http, HttpResponse, delay, type HttpResponseResolver } from "msw";
import type { ApprovalDetail, MailMessage, SessionUser } from "@/api/types";
import * as db from "./data";
import { llmGateway, llmStats, usageOperations, usageRuns, usageSummary } from "./usage";
import { dailySummaries } from "./daily-summaries";
import { policyHandlers } from "./policies";
import { commActionable, commDecided, commHandlers, commOnInbound, commView } from "./communications";
import { FLOW_CATALOG, FLOW_EXECUTIONS, FLOW_TASK_EXECUTIONS } from "./flow";

const API = "/api/v1";
// The mock session survives page reloads within the tab (sessionStorage); data changes do not (in-memory).
const store = typeof sessionStorage === "undefined" ? null : sessionStorage;
let session: SessionUser | null = (() => {
  const id = store?.getItem("mock.session");
  return id ? db.users.find((u) => u.id === id) ?? null : null;
})();
const setSession = (u: SessionUser | null) => {
  session = u;
  if (u) store?.setItem("mock.session", u.id);
  else store?.removeItem("mock.session");
};

const problem = (status: number, detail: string, code = "ERROR") =>
  HttpResponse.json({ type: "about:blank", title: detail, status, detail, code }, { status, headers: { "Content-Type": "application/problem+json" } });
const can = (perm: string) => !!session?.permissions.includes(perm);
const now = () => new Date().toISOString();
const nextId = (prefix: string) => `${prefix}-2026-${String(++db.state.seq).padStart(4, "0")}`;

/** Wrap a resolver with a session and permission check, plus a short realistic latency. */
function guard(perm: string | null, fn: HttpResponseResolver): HttpResponseResolver {
  return async (info) => {
    await delay(120);
    if (!session) return problem(401, "Not signed in", "UNAUTHENTICATED");
    if (perm && !can(perm)) return problem(403, `Requires ${perm}`, "FORBIDDEN");
    return fn(info);
  };
}
const list = <T,>(items: T[]) => HttpResponse.json({ items, total: items.length });
const find = <T extends { id: string | number }>(xs: T[], id: string) => xs.find((x) => String(x.id) === id);

function approvalView(x: ApprovalDetail): ApprovalDetail {
  const roles = x.current_stage_roles;
  const comm = commActionable(x, session);
  const actionable = comm ?? (x.status === "pending" && !!session && can("approvals.decide") && (session.roles.some((r) => roles.includes(r)) || db.isAdmin(session.roles)) && (x.requested_for_user !== session.id || db.isAdmin(session.roles)));
  const out = { ...x, ...commView(x), actionable, sla: db.slaFor(x) };
  if (x.action === "AP-QUO-SEND" && !can("sales.cost_view")) {
    const amounts = { ...(x.package["3_amounts"] as Record<string, unknown>) };
    delete amounts.cost_total;
    delete amounts.margin_pct;
    delete amounts.min_margin_pct;
    out.package = { ...x.package, "3_amounts": amounts };
  }
  return out;
}

// Like the session, the mock Outlook connection survives the reload that "connect" causes (sessionStorage).
const outlookStored = { status: "disconnected" as string, account_email: null as string | null, connected_at: null as string | null, last_sync_at: null as string | null };
const outlook = {
  provider: "outlook", enabled: true, configured: true, expected_email: "agent.demo@outlook.example", folder: "inbox",
  inbound_mailbox: "sales", last_error: null as string | null, send_enabled: false, allowed_recipients: ["@company.example"],
  ...outlookStored,
  ...(JSON.parse(store?.getItem("mock.outlook") ?? "{}") as Partial<typeof outlookStored>),
};
const saveOutlook = () => store?.setItem("mock.outlook", JSON.stringify({ status: outlook.status, account_email: outlook.account_email, connected_at: outlook.connected_at, last_sync_at: outlook.last_sync_at }));

// Master data mock: field descriptors mirror app/platform/mdm.py for two types (enough for the screen, axe and unit tests).
const mdField = (name: string, label: string, kind = "str", extra: Record<string, unknown> = {}) =>
  ({ name, label, kind, required: false, max_len: null, options: [], ref: null, readonly: false, generated: false, default: null, help: "", min: null, max: null, ...extra });
const mdTypes = () => [
  {
    name: "customers", label: "Customers", group: "Sales", read: ["sales.read"], write: "masterdata.customer_write", pk: "id", key: ["id"], can_create: true,
    description: "Customer master used for enquiry matching, quotations and opportunities.", used_by: "AG-02 customer matching, quotations",
    columns: ["id", "name", "gstin", "city", "active"], search: ["id", "name", "gstin", "city"],
    fields: [mdField("id", "Customer code", "code", { generated: true }), mdField("name", "Name", "str", { required: true }), mdField("gstin", "GSTIN", "gstin"),
      mdField("city", "City"), mdField("active", "Active", "bool", { default: true })],
  },
  {
    name: "items", label: "Materials and items", group: "Materials", read: ["sales.read", "procurement.read"], write: "masterdata.item_write", pk: "id", key: ["id"], can_create: true,
    description: "Material and item master.", used_by: "AG-02 item matching; AG-04 RFQs and POs",
    columns: ["id", "description", "item_type", "uom", "active"], search: ["id", "description"],
    fields: [mdField("id", "Item code", "code", { required: true }), mdField("description", "Description", "str", { required: true }),
      mdField("item_type", "Type", "enum", { required: true, options: ["FG", "RM", "WIP"] }), mdField("uom", "Unit of measure", "code", { required: true }),
      mdField("active", "Active", "bool", { default: true })],
  },
];
const mdRows: Record<string, Record<string, unknown>[]> = {
  customers: [{ _pk: "CUST-0042", _row_version: 1, _data_mode: "simulated", _source_system: "fixture", id: "CUST-0042", name: "Kaveri Motion Systems Pvt Ltd", gstin: "33AAACK1234F1Z5", city: "Hosur", active: true }],
  items: [{ _pk: "ALU-HSG-120", _row_version: 1, _data_mode: "simulated", _source_system: "fixture", id: "ALU-HSG-120", description: "Aluminium motor housing 120 mm", item_type: "FG", uom: "PCS", active: true }],
};

export const handlers = [
  // ------------------------------------------------------------ auth / system
  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay(250);
    const b = (await request.json()) as { email?: string; password?: string };
    const u = db.users.find((x) => x.email === b.email?.trim().toLowerCase());
    if (!u || !b.password) return problem(401, "Email or password is incorrect", "INVALID_CREDENTIALS");
    setSession(u);
    return HttpResponse.json({ user: u, csrf_token: "mock-csrf" });
  }),
  http.post(`${API}/auth/logout`, () => {
    setSession(null);
    return HttpResponse.json({ ok: true });
  }),
  // Mirror GET /api/v1/auth/demo and POST /api/v1/auth/demo-login with DEMO_LOGIN_EMAIL unset (the backend default).
  http.get(`${API}/auth/demo`, () => HttpResponse.json({ enabled: false })),
  http.post(`${API}/auth/demo-login`, () => problem(404, "demo sign-in is not available", "DEMO_LOGIN_UNAVAILABLE")),
  // Mirrors POST /api/v1/auth/password (current password required, at least 12 characters, other sessions signed out).
  http.post(`${API}/auth/password`, guard(null, async ({ request }) => {
    const b = (await request.json()) as { current_password?: string; new_password?: string };
    if (!b.current_password) return problem(400, "current password is wrong", "INVALID_CURRENT_PASSWORD");
    if (!b.new_password || b.new_password.length < 12) return problem(422, "new password rejected: at least 12 characters", "PASSWORD_POLICY");
    return HttpResponse.json({ ok: true, other_sessions_revoked: 0 });
  })),
  // ------------------------------------------------------------ master data (mirrors /api/v1/master-data; two types, read + create)
  http.get(`${API}/master-data/types`, guard(null, () => HttpResponse.json({ types: mdTypes().filter((t) => t.read.some(can)).map(({ read: _r, write, ...t }) => ({ ...t, can_write: can(write) })) }))),
  http.get(`${API}/master-data/:type`, guard(null, ({ params }) => {
    const t = mdTypes().find((x) => x.name === params.type);
    if (!t || !t.read.some(can)) return problem(403, "no access", "FORBIDDEN");
    const items = mdRows[t.name] ?? [];
    return HttpResponse.json({ type: t.name, items, total: items.length });
  })),
  http.get(`${API}/master-data/:type/:pk`, guard(null, ({ params }) => {
    const rec = (mdRows[String(params.type)] ?? []).find((r) => r._pk === params.pk);
    if (!rec) return problem(404, "not found", "NOT_FOUND");
    const t = mdTypes().find((x) => x.name === params.type)!;
    return HttpResponse.json({ record: rec, references: {}, history: [], can_write: can(t.write) });
  })),
  http.post(`${API}/master-data/:type`, guard(null, async ({ params, request }) => {
    const t = mdTypes().find((x) => x.name === params.type);
    if (!t || !can(t.write)) return problem(403, "permission required", "FORBIDDEN");
    const { values } = (await request.json()) as { values: Record<string, unknown> };
    const missing = t.fields.filter((f) => f.required && !f.generated && (values[f.name] == null || values[f.name] === "")).map((f) => `${f.label} (${f.name}) is required`);
    if (missing.length) return HttpResponse.json({ status: 422, code: "VALIDATION_FAILED", detail: missing.join("; "), errors: missing }, { status: 422 });
    const pk = String(values[t.pk] ?? `CUST-2026-${String((mdRows[t.name]?.length ?? 0) + 1).padStart(4, "0")}`);
    const rec = { ...values, [t.pk]: pk, _pk: pk, _row_version: 1, _data_mode: "live", _source_system: "standalone", active: values.active ?? true };
    (mdRows[t.name] ??= []).push(rec);
    return HttpResponse.json({ record: rec }, { status: 201 });
  })),
  http.get(`${API}/auth/me`, () => (session ? HttpResponse.json({ user: session, csrf_token: "mock-csrf" }) : problem(401, "Not signed in", "UNAUTHENTICATED"))),
  http.get(`${API}/system/info`, guard(null, () => HttpResponse.json({ env: "development", mail_mode: "simulator", llm_provider: "fixture", erp_mode: "fixture", emergency_stop: db.state.emergencyStop, data_notice: "Mock mode: in-browser fixture data (MSW). Nothing reaches the backend." }))),
  http.get(`${API}/stream`, guard(null, () => {
    const enc = new TextEncoder();
    const stream = new ReadableStream({ start(c) { c.enqueue(enc.encode(": mock stream\n\nevent: heartbeat\ndata: {}\n\n")); } });
    return new HttpResponse(stream, { headers: { "Content-Type": "text/event-stream" } });
  })),
  http.get(`${API}/items`, guard(null, () => list(db.items))),
  http.get(`${API}/procurement/items`, guard("procurement.read", () => list(db.items))),
  http.get(`${API}/users`, guard(null, () => list(db.users.map((u) => ({ id: u.id, name: u.name, roles: u.roles }))))),

  // ------------------------------------------------------------ sales
  http.get(`${API}/sales/enquiries`, guard("sales.read", () => list(db.enquiries.map(({ lines: _l, source_message: _s, customer: _c, workflow: _w, opportunity: _o, extraction: _e, ...e }) => e)))),
  http.get(`${API}/sales/enquiries/:id`, guard("sales.read", ({ params }) => {
    const e = find(db.enquiries, String(params.id));
    if (!e) return problem(404, "enquiry not found", "NOT_FOUND");
    const c = db.customers.find((x) => x.id === e.customer_id);
    return HttpResponse.json({ ...e, customer: c ? { ...c, contacts: [], quotations: [], enquiries: [], orders: db.opportunities } : null });
  })),
  http.get(`${API}/sales/quotations`, guard("sales.read", () => list(db.quotations.map(({ internal: _i, lines: _l, ...q }) => q)))),
  http.get(`${API}/sales/quotations/:id`, guard("sales.read", ({ params }) => {
    const q = find(db.quotations, String(params.id));
    if (!q) return problem(404, "quotation not found", "NOT_FOUND");
    if (can("sales.cost_view")) return HttpResponse.json(q);
    const { internal: _i, ...rest } = q;
    return HttpResponse.json(rest);
  })),
  http.get(`${API}/sales/quotations/:id/pdf`, guard("sales.read", () => problem(404, "PDF rendering is not available in mock mode", "NOT_FOUND"))),
  http.get(`${API}/sales/customers`, guard("sales.read", () => list(db.customers.map((c) => (can("customer.ar_view") ? c : { ...c, outstanding_ar: undefined }))))),
  http.get(`${API}/sales/customers/:id`, guard("sales.read", ({ params }) => {
    const c = find(db.customers, String(params.id));
    if (!c) return problem(404, "customer not found", "NOT_FOUND");
    return HttpResponse.json({ ...c, contacts: [], quotations: db.quotations.filter((q) => q.customer_id === c.id).map((q) => ({ id: q.id, version: q.version, status: q.status, grand_total: q.grand_total, created_at: q.created_at })), enquiries: db.enquiries.filter((e) => e.customer_id === c.id).map((e) => ({ id: e.id, status: e.status, created_at: e.created_at })), orders: db.opportunities.filter((o) => o.customer_id === c.id) });
  })),
  http.get(`${API}/sales/opportunities`, guard("sales.read", () => list(db.opportunities))),
  // S-2 / S-3 approval-gated follow-ups (customer and supplier): see ./communications.ts
  ...commHandlers({ API, guard, problem, session: () => session, now }),
  // Stage 2 dashboard aggregates (mirror of agent-backend reports.summary; the server counts in SQL).
  http.get(`${API}/sales/summary`, guard("sales.read", () => {
    const today = now().slice(0, 10);
    const open = db.opportunities.filter((o) => !["won", "lost"].includes(o.stage));
    const approvalsOverdue = db.approvals.map(approvalView).filter((a) => a.status === "pending" && a.sla?.state === "overdue" && ["AP-QUO-SEND", "AP-DISC", "AP-DEL-COMMIT", "AP-FUP-SEND"].includes(a.action)).length;
    return HttpResponse.json({
      metrics: {
        enquiries_today: db.enquiries.filter((e) => e.created_at.slice(0, 10) === today).length,
        quotations_sent_today: db.quotations.filter((q) => (q.sent_at ?? "").slice(0, 10) === today).length,
        needs_info: db.enquiries.filter((e) => e.status === "needs_info").length,
        awaiting_approval: db.quotations.filter((q) => q.status === "pending_approval").length,
        awaiting_customer: db.quotations.filter((q) => q.status === "sent").length,
        followups_due: db.followups.filter((f) => ["drafted", "scheduled"].includes(f.status) && f.due_date <= today).length,
        open_opportunities: open.length,
        pipeline_value_open: open.reduce((t, o) => t + Number(o.value ?? 0), 0).toFixed(2),
        enquiries_sla_overdue: db.enquiries.filter((e) => e.sla?.state === "overdue").length,
        approvals_sla_overdue: approvalsOverdue,
      },
      unavailable: {}, scope: can("sales.all_rows") ? "all" : "own", as_of: now(),
    });
  })),
  http.get(`${API}/procurement/summary`, guard("procurement.read", () => {
    const seesApprovals = can("approvals.read");
    const open = db.shortages.filter((x) => x.status === "open");
    const sent = db.rfqs.flatMap((r) => (r.suppliers ?? []).filter((x) => x.status === "sent").map((x) => ({ x, r })));
    return HttpResponse.json({
      metrics: {
        open_shortages: open.length,
        shortages_without_pr: open.filter((x) => !x.pr_id).length,
        open_prs: db.requisitions.filter((p) => !["closed", "cancelled", "ordered"].includes(p.status)).length,
        rfq_replies_outstanding: sent.length,
        rfq_replies_overdue: sent.filter(({ r }) => r.due_date && r.due_date < now().slice(0, 10)).length,
        quotes_to_review: db.supplierQuotes.filter((q) => ["needs_info", "conflict", "parse_failed", "received"].includes(q.status)).length,
        pos_unconfirmed: db.purchaseOrders.filter((p) => ["sent", "unconfirmed"].includes(p.status)).length,
        open_delays: 0, // the mock serves no delay records (GET /procurement/delays is empty)
        open_po_value: db.purchaseOrders.filter((p) => ["pending_approval", "approved", "sent", "confirmed", "unconfirmed", "delayed"].includes(p.status)).reduce((t, p) => t + Number(p.grand_total), 0).toFixed(2),
        approvals_pending: seesApprovals ? db.approvals.filter((a) => a.status === "pending" && ["AP-RFQ-SEND", "AP-SUP-SELECT", "AP-PO-ISSUE", "AP-SUP-FUP-SEND"].includes(a.action)).length : null,
        approvals_sla_overdue: null,
      },
      unavailable: seesApprovals ? { approvals_sla_overdue: "no approval SLA is configured for procurement actions (A-S2-SLA-2)" }
        : { approvals_pending: "requires approvals.read", approvals_sla_overdue: "requires approvals.read" },
      scope: "all", as_of: now(),
    });
  })),
  http.get(`${API}/sales/reports/:kind`, guard("sales.read", ({ params }) => {
    const as_of = now();
    switch (params.kind) {
      case "pipeline": return HttpResponse.json({ by_stage: { quoted: { count: 1, value: "311520.00" } }, ageing: [{ opportunity_id: "OPP-2026-0001", enquiry_id: "ENQ-2026-000418", stage: "quoted", age_days: 9, value: "311520.00" }], totals: { open_count: 1, conversion_pct: null }, as_of });
      case "pending_quotes": return HttpResponse.json({ items: [{ quotation_id: "QUO-2026-0142", version: 1, status: "pending_approval", waiting_on: "approval", customer_id: "CUST-0042", grand_total: "311520.00", valid_until: "2026-12-31", sent_at: null }] });
      case "lost_analysis": return HttpResponse.json({ count: 0, by_reason: {}, competitors: {}, items: [] });
      case "repeat_customers": return HttpResponse.json({ items: [{ customer_id: "CUST-0042", name: "Kaveri Motion Systems Pvt Ltd", enquiries: 1, won: 0, value_won: "0.00", repeat: false }] });
      case "activity": return HttpResponse.json({ date: as_of.slice(0, 10), enquiries_received: 1, quotations_sent: 0, enquiry_ids: ["ENQ-2026-000418"], quotation_ids: [] });
      default: return problem(404, `unknown report ${String(params.kind)}`, "NOT_FOUND");
    }
  })),

  // ------------------------------------------------------------ procurement
  http.get(`${API}/procurement/shortages`, guard("procurement.read", () => list(db.shortages))),
  http.get(`${API}/procurement/requisitions`, guard("procurement.read", () => list(db.requisitions))),
  http.get(`${API}/procurement/requisitions/:id`, guard("procurement.read", ({ params }) => { const r = find(db.requisitions, String(params.id)); return r ? HttpResponse.json(r) : problem(404, "PR not found", "NOT_FOUND"); })),
  http.get(`${API}/procurement/suppliers`, guard("procurement.read", ({ request }) => {
    const itemId = new URL(request.url).searchParams.get("item_id");
    if (!itemId) return list(db.suppliers);
    return HttpResponse.json({
      item_id: itemId, list_flags: [], as_of: now(),
      suppliers: db.suppliers.map((s) => ({ supplier_id: s.id, name: s.name, approved: s.approved, lead_time_days: { "SUP-011": 7, "SUP-019": 12, "SUP-044": 5 }[s.id], moq: "100", lot_size: "50", otd_pct: s.otd_pct ?? null, otd_basis: "last 12 months", incidents_12m: s.incidents_12m ?? 0, risk_flags: s.approved ? [] : ["unapproved_supplier"] })),
    });
  })),
  http.get(`${API}/procurement/suppliers/:id`, guard("procurement.read", ({ params }) => {
    const s = find(db.suppliers, String(params.id));
    if (!s) return problem(404, "supplier not found", "NOT_FOUND");
    return HttpResponse.json({ ...s, performance: { supplier_id: s.id, otd_pct: s.otd_pct ?? null, on_time: 0, due: 0, open_incidents: 0, delay_repeats: 0, computed_at: now() }, items: [], recent_purchases: [], quality_incidents: [], quotations: db.supplierQuotes.filter((q) => q.supplier_id === s.id), purchase_orders: db.purchaseOrders.filter((p) => p.supplier_id === s.id), messages: [] });
  })),
  http.get(`${API}/procurement/rfqs`, guard("procurement.read", () => list(db.rfqs))),
  http.get(`${API}/procurement/rfqs/:id`, guard("procurement.read", ({ params }) => { const r = find(db.rfqs, String(params.id)); return r ? HttpResponse.json(r) : problem(404, "RFQ not found", "NOT_FOUND"); })),
  http.post(`${API}/procurement/rfqs/:id/suppliers`, guard("procurement.write", async ({ params, request }) => {
    const r = find(db.rfqs, String(params.id));
    if (!r) return problem(404, "RFQ not found", "NOT_FOUND");
    if (!["draft", "pending_approval"].includes(r.status)) return problem(409, "RFQ is sent; the supplier list can no longer change", "ILLEGAL_TRANSITION");
    const b = (await request.json()) as { supplier_id: string; exception_reason?: string | null };
    const s = find(db.suppliers, b.supplier_id);
    if (!s) return problem(404, "supplier not found", "NOT_FOUND");
    if (!s.approved && !b.exception_reason?.trim()) return problem(422, "unapproved supplier needs an exception reason (PR-BR-06)", "EXCEPTION_REASON_REQUIRED");
    return HttpResponse.json(r);
  })),
  http.get(`${API}/procurement/supplier-quotations`, guard("procurement.read", ({ request }) => {
    const st = new URL(request.url).searchParams.get("status");
    return list(db.supplierQuotes.filter((q) => !st || q.status === st));
  })),
  http.get(`${API}/procurement/supplier-quotations/:id`, guard("procurement.read", ({ params }) => {
    const q = find(db.supplierQuotes, String(params.id));
    if (!q) return problem(404, "quotation not found", "NOT_FOUND");
    const m = db.messages.find((x) => x.id === q.source_message_id);
    return HttpResponse.json({ ...q, source_message: m ? { id: m.id, subject: m.subject, body_text: m.body_text, from: m.from_addr } : null });
  })),
  http.get(`${API}/procurement/comparisons/:id`, guard("procurement.read", ({ params }) => { const c = find(db.comparisons, String(params.id)); return c ? HttpResponse.json(c) : problem(404, "comparison not found", "NOT_FOUND"); })),
  http.post(`${API}/procurement/comparisons/:id/recompute`, guard("procurement.write", ({ params }) => {
    const c = find(db.comparisons, String(params.id));
    if (!c) return problem(404, "comparison not found", "NOT_FOUND");
    if (["pending_selection", "selected"].includes(c.status)) return problem(409, "selection in progress; comparison is frozen", "ILLEGAL_TRANSITION");
    return HttpResponse.json(c);
  })),
  http.post(`${API}/procurement/comparisons/:id/selection`, guard("procurement.select", ({ params }) => {
    const c = find(db.comparisons, String(params.id));
    if (!c) return problem(404, "comparison not found", "NOT_FOUND");
    if (c.pr.demand_status !== "confirmed") return problem(409, "demand is still provisional: selection and PO wait for order.confirmed (OQ-12)", "DEMAND_PROVISIONAL");
    return problem(501, "Selection after demand confirmation is not simulated in mock mode", "NOT_IMPLEMENTED");
  })),
  http.get(`${API}/procurement/purchase-orders`, guard("procurement.read", () => list(db.purchaseOrders))),
  http.get(`${API}/procurement/delays`, guard("procurement.read", () => list([]))),
  http.get(`${API}/procurement/reports/:kind`, guard("procurement.read", ({ params }) => {
    switch (params.kind) {
      case "pending": return HttpResponse.json({ rfqs_awaiting: [], pos_open: [], quotes_needing_review: [], as_of: now() });
      case "supplier_performance": return HttpResponse.json({ items: [{ supplier_id: "SUP-011", name: "Nilgiri Alloys Pvt Ltd", approved: true, otd_pct: "93.94", on_time: 31, due: 33, incidents_12m: 1, open_incidents: 0 }, { supplier_id: "SUP-019", name: "Palar Metals LLP", approved: true, otd_pct: "81.00", on_time: 81, due: 100, incidents_12m: 3, open_incidents: 0 }] });
      case "price_variation": return HttpResponse.json({ items: [] });
      case "expected_deliveries": return HttpResponse.json({ items: [] });
      default: return problem(404, `unknown report ${String(params.kind)}`, "NOT_FOUND");
    }
  })),

  // ------------------------------------------------------------ approvals
  http.get(`${API}/approvals`, guard("approvals.read", ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const status = sp.get("status") ?? "pending";
    let xs = db.approvals.map(approvalView);
    if (sp.get("mine") === "true") xs = xs.filter((x) => x.actionable);
    else if (status !== "all") xs = xs.filter((x) => (status === "decided" ? x.status !== "pending" : x.status === status));
    return list(xs.map(db.listApproval));
  })),
  http.get(`${API}/approvals/:id`, guard("approvals.read", ({ params }) => { const x = find(db.approvals, String(params.id)); return x ? HttpResponse.json(approvalView(x)) : problem(404, "approval not found", "NOT_FOUND"); })),
  http.get(`${API}/approvals/:id/snapshot`, guard("approvals.read", ({ params }) => {
    const x = find(db.approvals, String(params.id));
    if (!x) return problem(404, "approval not found", "NOT_FOUND");
    return HttpResponse.json({ id: x.snapshot_id, artifact_type: x.artifact_type, artifact_id: x.artifact_id, artifact_version: x.artifact_version, content_hash: x.artifact_hash, payload: x.package["2_artifact"] ?? {}, created_at: x.created_at, created_by: x.requested_by, masked: !can("sales.cost_view") });
  })),
  http.post(`${API}/approvals/:id/decision`, guard("approvals.decide", async ({ params, request }) => {
    const x = find(db.approvals, String(params.id));
    if (!x) return problem(404, "approval not found", "NOT_FOUND");
    const b = (await request.json()) as { decision: string; reason?: string | null; artifact_hash: string };
    if (x.status !== "pending") return problem(409, "approval is no longer pending", "APPROVAL_NOT_PENDING");
    const comm = commActionable(x, session);
    const requester = x.requested_for_user === session!.id || x.requested_by === session!.id;
    if (comm === false || (comm === null && x.requested_for_user === session!.id && !db.isAdmin(session!.roles))) {
      return requester ? problem(403, "you cannot approve your own request", "SELF_APPROVAL") : problem(403, "you are not an approver for this stage", "NOT_APPROVER");
    }
    if (comm === null && !session!.roles.some((r) => x.current_stage_roles.includes(r)) && !db.isAdmin(session!.roles)) return problem(403, "you are not an approver for this stage", "NOT_APPROVER");
    if (b.artifact_hash !== x.artifact_hash || commView(x).artifact_changed) return problem(409, "the artifact changed after the request", "ARTIFACT_CHANGED");
    if (b.decision !== "approve" && !b.reason?.trim()) return problem(422, "a reason is required", "REASON_REQUIRED");
    x.status = b.decision === "approve" ? "approved" : b.decision === "reject" ? "rejected" : "changes_requested";
    x.decided_at = now();
    x.decisions = [...x.decisions, { at: x.decided_at, by: session!.id, decision: b.decision, stage: x.stage, reason: b.reason ?? null }];
    if (x.artifact_type === "quotation") {
      const q = find(db.quotations, x.artifact_id);
      if (q) q.status = x.status === "approved" ? "sent" : "draft";
      if (q && x.status === "approved") q.sent_at = now();
      x.execution_status = x.status === "approved" ? "completed (simulated send)" : null;
    }
    if (comm !== null) commDecided(x, session!);
    db.audit.unshift({ id: db.audit.length + 1, ts: now(), actor: session!.id, actor_type: "user", action: "approval.decided", entity_type: "approval", entity_id: x.id, details: { decision: b.decision }, trace_id: x.trace_id, ip: null, prev_hash: "mock", hash: "mock" });
    return HttpResponse.json(approvalView(x));
  })),
  http.post(`${API}/approvals/delegate`, guard("approvals.decide", () => HttpResponse.json({ ok: true }))),

  // ------------------------------------------------------------ mail
  http.get(`${API}/mail/messages`, guard(null, ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const boxes = [can("sales.read") && "sales", can("procurement.read") && "purchase"].filter(Boolean);
    return list(db.messages.filter((m) => boxes.includes(m.mailbox) && (!sp.get("mailbox") || m.mailbox === sp.get("mailbox")) && (!sp.get("direction") || m.direction === sp.get("direction"))).map(({ body_text: _b, ...m }) => m));
  })),
  http.get(`${API}/mail/messages/:id`, guard(null, ({ params }) => { const m = find(db.messages, String(params.id)); return m ? HttpResponse.json({ ...m, attachments: [] }) : problem(404, "message not found", "NOT_FOUND"); })),
  http.get(`${API}/threads/:id`, guard(null, ({ params }) => {
    const t = find(db.threads, String(params.id));
    return t ? HttpResponse.json({ ...t, messages: db.messages.filter((m) => m.thread_id === t.id) }) : problem(404, "thread not found", "NOT_FOUND");
  })),
  http.post(`${API}/mail/inbound`, guard("mail.simulate", async ({ request }) => {
    const b = (await request.json()) as { mailbox: "sales" | "purchase"; from_addr: string; subject: string; body: string; in_reply_to: string | null };
    const id = nextId("MSG");
    const thread = db.threads.find((t) => t.mailbox === b.mailbox && b.subject.replace(/^re:\s*/i, "") === t.subject.replace(/^re:\s*/i, ""));
    const threadId = thread?.id ?? nextId("THR");
    const m: MailMessage = { id, provider_message_id: `<${id}@mock>`, mailbox: b.mailbox, direction: "in", thread_id: threadId, in_reply_to: b.in_reply_to, from_addr: b.from_addr, to_addrs: [`${b.mailbox}@company.example`], cc_addrs: [], subject: b.subject, body_text: b.body, snippet: b.body.slice(0, 160), attachment_ids: [], received_at: now(), classification: null, classification_confidence: null, party_type: null, party_id: null, linked_entity_type: null, linked_entity_id: null, source: "simulator", processed: false, created_at: now(), created_by: session!.id, updated_at: now(), updated_by: null, row_version: 1 };
    db.messages.unshift(m);
    commOnInbound(b.mailbox, b.from_addr.trim().toLowerCase(), session!.id, now());
    if (!thread) db.threads.push({ id: threadId, mailbox: b.mailbox, subject: b.subject, party_type: null, party_id: null, entity_type: null, entity_id: null, messages: [], created_at: now(), created_by: null, updated_at: now(), updated_by: null, row_version: 1 });
    return HttpResponse.json({ message_id: id, thread_id: threadId, duplicate: false }, { status: 201 });
  })),

  // ------------------------------------------------------------ agents / platform
  http.get(`${API}/agents`, guard("agents.read", () => HttpResponse.json({
    emergency_stop: db.state.emergencyStop,
    agents: [["AG-02", "Sales & CRM"], ["AG-04", "Procurement & Supplier"], ["AG-03", "Inventory (stub)"], ["AG-05", "Planning (stub)"], ["AG-08", "Finance (stub)"]].map(([id, name]) => ({
      agent_id: id, name, stub: name.includes("stub"), paused: db.state.paused.has(id), pause_reason: db.state.paused.has(id) ? "paused in mock" : null,
      capabilities: db.tasks.filter((t) => t.agent_id === id).map((t) => ({ name: t.capability, level: "L2", description: `${t.capability} capability`, paused: db.state.paused.has(`${id}:${t.capability}`), pause_reason: null })),
      task_counts: { completed: db.tasks.filter((t) => t.agent_id === id).length }, llm_tool_allowlist: [],
    })),
    jobs: [{ job_id: "JOB-01-followups", locked_by: null, locked_until: null, last_run_at: "2026-12-10T03:30:00Z", last_status: "ok", last_detail: "0 follow-ups due" }],
  }))),
  http.post(`${API}/agents/:id/:action`, guard("agents.control", async ({ params, request }) => {
    const b = (await request.json()) as { capability?: string | null };
    const scope = b.capability ? `${String(params.id)}:${b.capability}` : String(params.id);
    if (params.action === "pause") db.state.paused.add(scope); else db.state.paused.delete(scope);
    return HttpResponse.json({ scope, paused: params.action === "pause" });
  })),
  http.post(`${API}/emergency-stop`, guard("emergency_stop", async ({ request }) => {
    const b = (await request.json()) as { active: boolean };
    db.state.emergencyStop = b.active;
    return HttpResponse.json({ emergency_stop: b.active });
  })),
  http.get(`${API}/metrics`, guard("agents.read", () => HttpResponse.json({ tasks_by_status: { completed: db.tasks.length }, queue_depth: 0, queue_oldest_age_s: 0, approvals_pending: db.approvals.filter((x) => x.status === "pending").length, llm_calls: 6, llm_cost_inr: "0.00", tool_errors: 0, events_dead_letter: 0, workflows_by_status: { waiting: 2 } }))),
  http.get(`${API}/tasks`, guard("agents.read", ({ request }) => {
    const sp = new URL(request.url).searchParams;
    return list(db.tasks.filter((t) => (!sp.get("agent_id") || t.agent_id === sp.get("agent_id")) && (!sp.get("status") || t.status === sp.get("status"))));
  })),
  http.get(`${API}/tasks/:id`, guard("agents.read", ({ params }) => { const t = find(db.tasks, String(params.id)); return t ? HttpResponse.json({ ...t, tool_calls: [], llm_runs: [] }) : problem(404, "task not found", "NOT_FOUND"); })),
  http.get(`${API}/workflows`, guard("agents.read", () => list(db.workflows))),
  http.get(`${API}/workflows/:id`, guard("agents.read", ({ params }) => { const w = find(db.workflows, String(params.id)); return w ? HttpResponse.json(w) : problem(404, "workflow not found", "NOT_FOUND"); })),
  http.get(`${API}/traces/:id`, guard("agents.read", ({ params }) => HttpResponse.json({ trace_id: params.id, workflows: db.workflows, tasks: db.tasks, events: db.events, approvals: db.approvals.map(db.listApproval), audit: db.audit }))),
  http.get(`${API}/events`, guard("agents.read", () => list(db.events))),
  // Agent Flow (read-only): captured real responses; see ./flow.ts. Roles are withheld without policies.read, as on the server.
  http.get(`${API}/flow/catalog`, guard("agents.read", () => HttpResponse.json(can("policies.read") ? FLOW_CATALOG
    : { ...FLOW_CATALOG, approvals: FLOW_CATALOG.approvals.map((a) => ({ ...a, roles: null })) }))),
  http.get(`${API}/flow/execution`, guard("agents.read", ({ request }) => {
    const q = new URL(request.url).searchParams;
    const taskId = q.get("task_id"), wfId = q.get("workflow_id");
    if (!taskId === !wfId) return problem(422, "give exactly one of task_id or workflow_id", "INVALID");
    if (wfId) return FLOW_EXECUTIONS[wfId] ? HttpResponse.json(FLOW_EXECUTIONS[wfId]) : problem(404, "workflow not found", "NOT_FOUND");
    if (FLOW_TASK_EXECUTIONS[taskId!]) return HttpResponse.json(FLOW_TASK_EXECUTIONS[taskId!]);
    const t = find(db.tasks, taskId!);
    const ex = t?.workflow_id ? FLOW_EXECUTIONS[t.workflow_id] : undefined;
    if (!t || !ex) return problem(404, "task not found", "NOT_FOUND");
    const twin = ex.tasks.find((x) => x.capability === t.capability) ?? null;
    return HttpResponse.json({ ...ex, focus: { kind: "task", id: t.id, task: twin && { ...twin, id: t.id } } });
  })),
  http.get(`${API}/daily-summaries`, guard("agents.read", ({ request }) => {
    const agent = new URL(request.url).searchParams.get("agent_id");
    return list(dailySummaries.filter((x) => !agent || x.agent_id === agent).map((x) => ({ id: x.id, agent_id: x.agent_id, date: x.date, created_at: x.as_of })));
  })),
  http.get(`${API}/daily-summaries/:id`, guard("agents.read", ({ params }) => {
    const x = find(dailySummaries, String(params.id));
    return x ? HttpResponse.json(x) : problem(404, "daily summary not found", "NOT_FOUND");
  })),
  http.post(`${API}/dev/run-job/:id`, guard("agents.control", ({ params }) => HttpResponse.json({ job_id: params.id, detail: "ran in mock mode (no effect)" }))),
  ...policyHandlers({ API, guard, problem, session: () => session, now }),
  // PROPOSED Outlook mailbox (agent-backend B-04). Mock "connect" returns a same-site URL instead of Microsoft sign-in.
  http.get(`${API}/mail/connections/outlook`, guard("policies.read", () => HttpResponse.json(outlook))),
  http.post(`${API}/mail/connections/outlook/connect`, guard("policies.write", () => {
    Object.assign(outlook, { status: "connected", account_email: "agent.demo@outlook.example", connected_at: new Date().toISOString(), last_error: null });
    saveOutlook();
    return HttpResponse.json({ authorize_url: "/platform/admin?tab=mail&outlook=connected" });
  })),
  http.post(`${API}/mail/connections/outlook/sync`, guard("policies.write", () => {
    if (outlook.status !== "connected") return problem(409, "Outlook mailbox is not connected", "MAIL_NOT_CONNECTED");
    outlook.last_sync_at = new Date().toISOString();
    saveOutlook();
    return HttpResponse.json({ detail: "0 new message(s) from Outlook (0 checked)", ...outlook });
  })),
  http.post(`${API}/mail/connections/outlook/disconnect`, guard("policies.write", () => {
    Object.assign(outlook, { status: "disconnected", account_email: null, connected_at: null, last_sync_at: null, last_error: null });
    saveOutlook();
    return HttpResponse.json(outlook);
  })),
  http.get(`${API}/audit`, guard("audit.read", ({ request }) => {
    const sp = new URL(request.url).searchParams;
    return list(db.audit.filter((e) => (!sp.get("entity_id") || e.entity_id === sp.get("entity_id")) && (!sp.get("actor") || e.actor === sp.get("actor"))));
  })),
  http.get(`${API}/usage/summary`, guard("agents.read", ({ request }) => usageSummary(Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get("days") ?? 7)))))),
  http.get(`${API}/usage/runs`, guard("agents.read", ({ request }) => usageRuns(new URL(request.url)))),
  http.get(`${API}/usage/operations`, guard("agents.read", ({ request }) => usageOperations(Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get("days") ?? 7))),
    { running: db.tasks.filter((t) => ["assigned", "in_progress", "waiting_peer"].includes(t.status)).length, pending: db.tasks.filter((t) => ["created", "retry_wait"].includes(t.status)).length }))),
  http.get(`${API}/llm/gateway`, guard("agents.read", () => llmGateway())),
  http.get(`${API}/llm/stats`, guard("agents.read", ({ request }) => llmStats(Math.min(129_600, Math.max(5, Number(new URL(request.url).searchParams.get("minutes") ?? 60)))))),
  http.get(`${API}/audit/verify`, guard("audit.read", () => HttpResponse.json({ intact: true, first_bad_id: null }))),
  http.get(`${API}/audit/:id/history`, guard(null, ({ params }) => list(db.audit.filter((e) => e.entity_id === params.id)))),
  http.get(`${API}/notifications`, guard(null, () => {
    const xs = db.notifications.filter((n) => n.user_id === session!.id || (n.role && session!.roles.includes(n.role)));
    return HttpResponse.json({ items: xs, unread: xs.filter((n) => !n.read).length });
  })),
  http.post(`${API}/notifications/:id/read`, guard(null, ({ params }) => { const n = find(db.notifications, String(params.id)); if (n) n.read = true; return HttpResponse.json({ ok: true }); })),
  http.get(`${API}/skills`, guard("agents.read", () => HttpResponse.json({ runtime_version: "mock", discovery_errors: [], skills: db.skills }))),
  http.get(`${API}/skills/executions`, guard("agents.read", () => list([]))),
  http.get(`${API}/skills/:id`, guard("agents.read", ({ params }) => { const s = find(db.skills, String(params.id)); return s ? HttpResponse.json({ ...s, content_hash: "mock", sections: { purpose: s.description }, files: [], recent_executions: [] }) : problem(404, "skill not found", "NOT_FOUND"); })),
  http.post(`${API}/skills/:id/:action`, guard("agents.control", async ({ params, request }) => {
    const s = find(db.skills, String(params.id));
    if (!s) return problem(404, "skill not found", "NOT_FOUND");
    const b = (await request.json()) as { reason?: string | null };
    if (params.action === "disable" && !b.reason?.trim()) return problem(422, "a reason is required to disable a skill", "REASON_REQUIRED");
    if (s.required) return problem(409, "required skills cannot be disabled", "ILLEGAL_TRANSITION");
    s.enabled = params.action === "enable";
    s.disabled_reason = s.enabled ? null : b.reason ?? null;
    return HttpResponse.json({ skill_id: s.id, enabled: s.enabled });
  })),

  // Anything else is reported honestly instead of pretending to work.
  http.all(`${API}/*`, guard(null, ({ request }) => problem(501, `${request.method} ${new URL(request.url).pathname} is not available in mock mode`, "NOT_IMPLEMENTED"))),
];
