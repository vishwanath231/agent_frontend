/**
 * MSW mirror of the S-2 / S-3 approval-gated outbound messages (agent-backend app/agents/sales/followups.py,
 * app/agents/procurement/supplier_followups.py, app/platform/send_authorisation.py). Development and tests only.
 *
 * Like the backend it binds an approval to one content version + hash, supersedes a pending approval on edit, refuses
 * to send without an approved, unchanged message, never sends twice (one execution per follow-up), honours the
 * dev-only `fault_injection.mail_send_fail` counter, and closes unsent follow-ups when the counterparty replies.
 * NOT the authority: the backend enforces all of this; the mock only lets the UI be exercised without it.
 *
 * State is kept in sessionStorage so a lifecycle can switch signed-in users (each sign-in reloads the page).
 */
import { http, HttpResponse, type HttpResponseResolver } from "msw";
import type { ApprovalDetail, AuditEntry, Followup, MailMessage, SessionUser, SupplierFollowup } from "@/api/types";
import * as db from "./data";

interface Ctx {
  API: string;
  guard: (perm: string | null, fn: HttpResponseResolver) => HttpResponseResolver;
  problem: (status: number, detail: string, code?: string) => Response;
  session: () => SessionUser | null;
  now: () => string;
}
interface Execution { key: string; execution_id: string; artifact_id: string; action_type: string; status: string; attempts: number; approval_id: string | null; artifact_version: number; recipient: string | null; mode: string; provider_message_id: string | null; error: string | null; trace_id: string | null; created_at: string }

const KEY = "mock.comm";
const store = typeof sessionStorage === "undefined" ? null : sessionStorage;
const COMM_ACTIONS = ["AP-FUP-SEND", "AP-SUP-FUP-SEND"];
/** Mirror of policies.communication_approvals (ADR-017): roles per action and whether the requester may approve. */
const RULES: Record<string, { roles: string[]; requesterMayApprove: boolean }> = {
  "AP-FUP-SEND": { roles: ["sales_head"], requesterMayApprove: true },
  "AP-SUP-FUP-SEND": { roles: ["purchase_exec", "purchase_manager"], requesterMayApprove: false },
};
const state = { executions: [] as Execution[], seq: 0, faultSendFail: 0 };

function load() {
  const raw = store?.getItem(KEY);
  if (!raw) return;
  const s = JSON.parse(raw) as { followups: Followup[]; supplierFollowups: SupplierFollowup[]; approvals: ApprovalDetail[]; messages: MailMessage[]; audit: AuditEntry[]; executions: Execution[]; seq: number; faultSendFail: number; rfqResponded: string[] };
  db.followups.splice(0, db.followups.length, ...s.followups);
  db.supplierFollowups.splice(0, db.supplierFollowups.length, ...s.supplierFollowups);
  db.approvals.push(...s.approvals.filter((x) => !db.approvals.some((y) => y.id === x.id)));
  db.messages.unshift(...s.messages);
  db.audit.unshift(...s.audit);
  Object.assign(state, { executions: s.executions, seq: s.seq, faultSendFail: s.faultSendFail });
  db.policies.fault_injection = { ...db.policies.fault_injection, value: { ...db.policies.fault_injection.value, mail_send_fail: s.faultSendFail } };
}
function save() {
  store?.setItem(KEY, JSON.stringify({
    followups: db.followups, supplierFollowups: db.supplierFollowups, approvals: db.approvals.filter((x) => COMM_ACTIONS.includes(x.action)),
    messages: db.messages.filter((m) => m.id.startsWith("MSG-C")), audit: db.audit.filter((e) => e.id >= 10_000), executions: state.executions,
    seq: state.seq, faultSendFail: state.faultSendFail,
  }));
}
load();

const id = (p: string) => `${p}-2026-${String(9000 + ++state.seq)}`;
const hashOf = (x: { id: string; content_version: number }) => `mock-${x.id}-v${x.content_version}`;
const findF = (fid: string) => db.followups.find((f) => f.id === fid);
const findS = (sid: string) => db.supplierFollowups.find((f) => f.id === sid);
const quotationOf = (f: Followup) => db.quotations.find((q) => q.id === f.quotation_id);
const supplierEmail = (sid: string) => db.suppliers.find((s) => s.id === sid)?.email ?? null;
const sfuView = (f: SupplierFollowup): SupplierFollowup => ({ ...f, to: supplierEmail(f.supplier_id), content_hash: hashOf(f) });

function audit(actor: string, action: string, entity_type: string, entity_id: string, details: Record<string, unknown>, now: string) {
  db.audit.unshift({ id: 10_000 + db.audit.length + state.seq++, ts: now, actor, actor_type: actor.startsWith("USR") ? "user" : "agent", action, entity_type, entity_id, details, trace_id: null, ip: null, prev_hash: "mock", hash: "mock" });
}

/** Current hash of the artifact behind a communication approval (null if unknown). */
function currentHash(x: ApprovalDetail): string | null {
  const art = x.artifact_type === "followup" ? findF(x.artifact_id) : findS(x.artifact_id);
  return art ? hashOf(art) : null;
}

/** approvals.can_decide for the communication actions: role holder, or the requester where the policy allows it. */
export function commActionable(x: ApprovalDetail, u: SessionUser | null): boolean | null {
  const rule = RULES[x.action];
  if (!rule) return null;
  if (!u || x.status !== "pending" || !u.permissions.includes("approvals.decide")) return false;
  const requester = u.id === x.requested_by || u.id === x.requested_for_user;
  if (requester && !db.isAdmin(u.roles)) return rule.requesterMayApprove; // ADR-025: the administrator also on its own requests
  return u.roles.some((r) => rule.roles.includes(r)) || db.isAdmin(u.roles); // ADR-025: the administrator decides any stage
}
export function commView(x: ApprovalDetail): Partial<ApprovalDetail> {
  if (!RULES[x.action]) return {};
  const cur = currentHash(x);
  return { current_artifact_hash: cur ?? x.artifact_hash, artifact_changed: cur !== null && cur !== x.artifact_hash };
}
/** Called by the decision handler after an AP-FUP-SEND / AP-SUP-FUP-SEND decision (approvals.on_decided). */
export function commDecided(x: ApprovalDetail, u: SessionUser) {
  const art = x.artifact_type === "followup" ? findF(x.artifact_id) : findS(x.artifact_id);
  const last = x.decisions[x.decisions.length - 1];
  const requester = u.id === x.requested_by || u.id === x.requested_for_user;
  const bandRole = u.roles.some((r) => (RULES[x.action]?.roles ?? []).includes(r));
  if (last) Object.assign(last, { roles: u.roles, basis: !bandRole && db.isAdmin(u.roles) ? "admin" : requester ? "requester" : "role" });
  if (art && art.approval_id === x.id && art.content_version === x.artifact_version) {
    art.status = x.status;
    art.row_version += 1;
  }
  save();
}

function supersede(approvalId: string | null, actor: string, reason: string, now: string) {
  const x = db.approvals.find((a) => a.id === approvalId);
  if (x && x.status === "pending") {
    x.status = "cancelled";
    x.decisions = [...x.decisions, { decision: "cancelled", by: actor, reason, at: now, stage: x.stage }];
    audit(actor, "approval.superseded", "approval", x.id, { reason }, now);
  }
}

function newApproval(action: string, artifactType: string, art: { id: string; content_version: number }, requestedBy: string, requestedFor: string | null, message: Record<string, unknown>, related: Record<string, string>, now: string): ApprovalDetail {
  const x: ApprovalDetail = {
    id: id("APR"), action, status: "pending", band: null, amount: null, currency: "INR", artifact_type: artifactType, artifact_id: art.id, artifact_version: art.content_version,
    artifact_hash: hashOf(art), required_roles: [RULES[action].roles], stage: 1, requested_by: requestedBy, requested_for_user: requestedFor, decisions: [],
    expires_at: new Date(Date.parse(now) + 7 * 86_400_000).toISOString(), decided_at: null, execution_status: null, workflow_id: null, related, trace_id: null,
    snapshot_id: 9000 + state.seq, actionable: false, current_stage_roles: RULES[action].roles,
    package: {
      "1_request": { action, summary: `Authorise sending ${art.id} v${art.content_version}` },
      "2_artifact": message,
      "3_amounts": { note: "no commercial change" },
      "8_recipients": [{ to: message.to, cc: [] }],
      "9_effect_of_approval": `The execution service sends this exact message once (key ${action === "AP-FUP-SEND" ? "FUP_SEND" : "SUP_FUP_SEND"}|${art.id})`,
    },
    current_artifact_hash: hashOf(art), artifact_changed: false, created_at: now, created_by: requestedBy, updated_at: now, updated_by: requestedBy, row_version: 1,
  };
  db.approvals.push(x);
  audit(requestedBy, "approval.requested", "approval", x.id, { artifact_id: art.id, content_version: art.content_version }, now);
  return x;
}

function record(artId: string, actionType: string, approvalId: string | null, status: string, version: number, currentHashValue: string) {
  const aprs = db.approvals.filter((a) => a.artifact_id === artId);
  const exes = state.executions.filter((e) => e.artifact_id === artId && e.action_type === actionType);
  const ids = [artId, ...aprs.map((a) => a.id), ...exes.map((e) => e.execution_id)];
  return {
    status, content_version: version, current_hash: currentHashValue, approval_id: approvalId,
    approvals: aprs.map((a) => ({ approval_id: a.id, action: a.action, status: a.status, content_version: a.artifact_version, content_hash: a.artifact_hash, requested_by: a.requested_by, created_at: a.created_at, expires_at: a.expires_at, decisions: a.decisions, execution_status: a.execution_status, message: a.package["2_artifact"] ?? null, snapshot_id: a.snapshot_id })),
    executions: exes.map(({ key: _k, artifact_id: _a, action_type: _t, ...e }) => e),
    history: db.audit.filter((e) => e.entity_id !== null && ids.includes(e.entity_id)).slice().reverse().map((e) => ({ at: e.ts, actor: e.actor, action: e.action, entity: `${e.entity_type}:${e.entity_id}`, details: e.details, trace_id: e.trace_id })),
  };
}

/** Mirror of execution.next_window_open: null when sending is allowed now; else the next opening (policy send_window, IST). */
function windowNextOpen(nowIso: string): string | null {
  const w = db.policies.send_window?.value as { enforce: boolean; days: string; start: number; end: number } | undefined;
  if (!w?.enforce) return null;
  const n = ({ "Mon-Fri": 5, "Mon-Sat": 6, "Mon-Sun": 7 } as Record<string, number>)[w.days] ?? 6;
  const OFF = 330 * 60_000;
  const ist = new Date(Date.parse(nowIso) + OFF);
  const wd = (d: Date) => (d.getUTCDay() + 6) % 7;
  if (wd(ist) < n && ist.getUTCHours() >= w.start && ist.getUTCHours() < w.end) return null;
  for (let i = 0; i < 9; i++) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + i, w.start));
    if (wd(d) < n && d > ist) return new Date(d.getTime() - OFF).toISOString();
  }
  return null;
}

/**
 * execution.execute_send: one execution per key; a sent key returns the earlier execution (duplicate). Verifies the
 * approval (approved, same version + hash) and fails while the fault-injection counter is above zero.
 */
function executeSend(c: Ctx, o: { key: string; actionType: string; art: { id: string; content_version: number; approval_id: string | null }; to: string; mailbox: "sales" | "purchase"; subject: string; body: string; threadId: string | null; actor: string }) {
  const now = c.now();
  let exe = state.executions.find((e) => e.key === o.key);
  if (exe?.status === "sent") return { exe, duplicate: true as const };
  const apr = db.approvals.find((a) => a.id === o.art.approval_id);
  if (!apr || apr.status !== "approved" || apr.artifact_version !== o.art.content_version || apr.artifact_hash !== hashOf(o.art)) {
    return { error: c.problem(409, "approval is not valid for this exact message", "APPROVAL_INVALID") };
  }
  const until = windowNextOpen(now);
  if (until && !apr.related?.send_window_override) {
    apr.execution_status = "deferred";
    apr.send_deferred_until = until;
    audit(o.actor, "execution.deferred", "approval", apr.id, { key: o.key, not_before: until }, now);
    return { deferred: until };
  }
  if (!exe) {
    exe = { key: o.key, execution_id: id("EXE"), artifact_id: o.art.id, action_type: o.actionType, status: "pending", attempts: 0, approval_id: apr.id, artifact_version: o.art.content_version, recipient: o.to, mode: "simulator", provider_message_id: null, error: null, trace_id: null, created_at: now };
    state.executions.push(exe);
  }
  exe.attempts += 1;
  if (state.faultSendFail > 0) {
    state.faultSendFail -= 1;
    db.policies.fault_injection = { ...db.policies.fault_injection, value: { ...db.policies.fault_injection.value, mail_send_fail: state.faultSendFail } };
    exe.status = "failed";
    exe.error = "simulated mail adapter failure (fault injection)";
    audit(o.actor, "execution.failed", "execution", exe.execution_id, { key: o.key, error: exe.error }, now);
    return { exe, failed: true as const };
  }
  const msgId = `MSG-C-${String(state.seq++).padStart(4, "0")}`;
  db.messages.unshift({
    id: msgId, provider_message_id: `<sim-${msgId}@outbox.local>`, mailbox: o.mailbox, direction: "out", thread_id: o.threadId, in_reply_to: null, from_addr: `${o.mailbox}@company.example`,
    to_addrs: [o.to], cc_addrs: [], subject: o.subject, body_text: o.body, snippet: o.body.slice(0, 160), attachment_ids: [], received_at: now, classification: null, classification_confidence: null,
    party_type: null, party_id: null, linked_entity_type: null, linked_entity_id: o.art.id, source: "simulator", processed: true, created_at: now, created_by: o.actor, updated_at: now, updated_by: null, row_version: 1,
  });
  Object.assign(exe, { status: "sent", error: null, provider_message_id: `<sim-${msgId}@outbox.local>` });
  apr.execution_status = "executed";
  audit(o.actor, "execution.sent", "execution", exe.execution_id, { key: o.key, recipient: o.to }, now);
  return { exe, duplicate: false as const };
}

const EDIT_LOCKED = ["sent", "cancelled", "skipped", "scheduled"];

export function commHandlers(c: Ctx) {
  const { API, guard, problem } = c;
  const me = () => c.session()!;
  const deferredResponse = (ids: Record<string, string | null>, until: string, apr: string | null, resend: string) => {
    const a = db.approvals.find((x) => x.id === apr);
    if (a) a.related = { ...a.related, resend };
    save();
    return HttpResponse.json({ ...ids, approval_id: apr, deferred: true, not_before: until, resend_task_id: "TSK-MOCK-RESEND", detail: "outside the send window" }, { status: 202 });
  };
  function sendFup(f: Followup, actor: string) {
    const q = quotationOf(f);
    const r = executeSend(c, { key: `FUP_SEND|${f.id}`, actionType: "FUP_SEND", art: f, to: q?.contact_email ?? "", mailbox: "sales", subject: f.draft_subject ?? "", body: f.draft_body ?? "", threadId: "THR-2026-0002", actor });
    if ("error" in r) return r.error!;
    if ("deferred" in r) return deferredResponse({ followup_id: f.id }, r.deferred ?? "", f.approval_id, `fup|${f.id}|${actor}`);
    if ("failed" in r) {
      Object.assign(f, { status: "failed", row_version: f.row_version + 1 });
      save();
      return problem(502, "simulated mail adapter failure (fault injection)", "SEND_FAILED");
    }
    if (!r.duplicate) {
      Object.assign(f, { status: "sent", row_version: f.row_version + 1 });
      audit(actor, "followup.sent", "followup", f.id, { approval_id: f.approval_id, to: q?.contact_email, execution_id: r.exe.execution_id }, c.now());
    }
    save();
    return HttpResponse.json({ followup_id: f.id, execution_id: r.exe.execution_id, duplicate: r.duplicate, status: f.status, approval_id: f.approval_id });
  }
  function sendSfu(f: SupplierFollowup, actor: string) {
    const to = supplierEmail(f.supplier_id) ?? "";
    const r = executeSend(c, { key: `SUP_FUP_SEND|${f.id}`, actionType: "SUP_FUP_SEND", art: f, to, mailbox: "purchase", subject: f.subject, body: f.body, threadId: f.thread_id, actor });
    if ("error" in r) return r.error!;
    if ("deferred" in r) return deferredResponse({ supplier_followup_id: f.id }, r.deferred ?? "", f.approval_id, `sfu|${f.id}|${actor}`);
    if ("failed" in r) {
      Object.assign(f, { status: "failed", row_version: f.row_version + 1 });
      save();
      return problem(502, "simulated mail adapter failure (fault injection)", "SEND_FAILED");
    }
    if (!r.duplicate) {
      Object.assign(f, { status: "sent", execution_id: r.exe.execution_id, sent_at: c.now(), row_version: f.row_version + 1 });
      audit(actor, "supplier_followup.sent", "supplier_followup", f.id, { approval_id: f.approval_id, to, execution_id: r.exe.execution_id }, c.now());
    }
    save();
    return HttpResponse.json({ supplier_followup_id: f.id, execution_id: r.exe.execution_id, duplicate: r.duplicate, status: f.status, approval_id: f.approval_id });
  }
  return [
    // ---------------------------------------------------------------- P-01 §11 approver override of a deferred send
    http.post(`${API}/approvals/:id/send-window-override`, guard("approvals.decide", async ({ params, request }) => {
      const a = db.approvals.find((x) => x.id === String(params.id));
      if (!a) return problem(404, "approval not found", "NOT_FOUND");
      if (a.status !== "approved" || a.execution_status !== "deferred") return problem(409, "nothing to release", "NOT_DEFERRED");
      const u = me();
      if ((u.id === a.requested_by || u.id === a.requested_for_user) && !db.isAdmin(u.roles)) return problem(403, "the requester cannot override the send window for their own request", "SELF_APPROVAL");
      if (!a.required_roles.flat().some((r) => u.roles.includes(r)) && !db.isAdmin(u.roles)) return problem(403, "only an approver of this request can override the send window", "NOT_APPROVER");
      const b = (await request.json()) as { reason?: string };
      if ((b.reason ?? "").trim().length < 5) return problem(422, "reason: at least 5 characters", "VALIDATION_FAILED");
      a.related = { ...a.related, send_window_override: u.id };
      audit(u.id, "approval.send_window_override", "approval", a.id, { reason: b.reason }, c.now());
      const [kind, artId, actor] = (a.related.resend ?? "").split("|");
      const res = kind === "fup" ? findF(artId) && sendFup(findF(artId)!, actor) : kind === "sfu" ? findS(artId) && sendSfu(findS(artId)!, actor) : null;
      save();
      return HttpResponse.json({ ...a, released_tasks: res ? ["TSK-MOCK-RESEND"] : [] });
    })),
    // ---------------------------------------------------------------- S-2 customer follow-ups
    http.get(`${API}/sales/followups`, guard("sales.read", () => HttpResponse.json({ items: db.followups, total: db.followups.length }))),
    http.get(`${API}/sales/followups/:id`, guard("sales.read", ({ params }) => {
      const f = findF(String(params.id));
      if (!f) return problem(404, "follow-up not found", "NOT_FOUND");
      return HttpResponse.json({ ...f, to: quotationOf(f)?.contact_email ?? null, content_hash: hashOf(f) });
    })),
    http.put(`${API}/sales/followups/:id/draft`, guard("sales.write", async ({ params, request }) => {
      const f = findF(String(params.id));
      if (!f) return problem(404, "follow-up not found", "NOT_FOUND");
      if (request.headers.get("If-Match") !== String(f.row_version)) return problem(412, `row_version is ${f.row_version}`, "VERSION_CONFLICT");
      if (EDIT_LOCKED.includes(f.status)) return problem(409, `follow-up is ${f.status}; it can no longer be edited`, "ILLEGAL_TRANSITION");
      const b = (await request.json()) as { subject: string; body: string };
      if (!b.subject?.trim() || !b.body?.trim()) return problem(422, "subject and body are required", "VALIDATION_FAILED");
      if (b.subject === f.draft_subject && b.body === f.draft_body) return HttpResponse.json({ ...f, content_hash: hashOf(f) });
      supersede(f.approval_id, me().id, "message edited", c.now());
      Object.assign(f, { draft_subject: b.subject, draft_body: b.body, content_version: f.content_version + 1, status: "drafted", approval_id: null, row_version: f.row_version + 1, updated_by: me().id });
      audit(me().id, "followup.edited", "followup", f.id, { content_version: f.content_version }, c.now());
      save();
      return HttpResponse.json({ ...f, content_hash: hashOf(f) });
    })),
    http.post(`${API}/sales/followups/:id/request-approval`, guard("sales.write", ({ params }) => {
      const f = findF(String(params.id));
      if (!f) return problem(404, "follow-up not found", "NOT_FOUND");
      if (!["drafted", "changes_requested", "rejected"].includes(f.status)) return problem(409, `follow-up is ${f.status}`, "ILLEGAL_TRANSITION");
      const q = quotationOf(f);
      if (q?.status !== "sent") return problem(409, `quotation is ${q?.status ?? "missing"}; follow-up not needed`, "FOLLOWUP_NOT_NEEDED");
      const x = newApproval("AP-FUP-SEND", "followup", f, me().id, f.owner_user_id, { followup_id: f.id, content_version: f.content_version, to: q.contact_email, subject: f.draft_subject, body: f.draft_body, attachments: [] }, { quotation_id: q.id }, c.now());
      Object.assign(f, { status: "pending_approval", approval_id: x.id, row_version: f.row_version + 1 });
      save();
      return HttpResponse.json({ followup_id: f.id, approval_id: x.id, content_version: f.content_version, artifact_hash: x.artifact_hash, required_roles: x.required_roles }, { status: 201 });
    })),
    http.post(`${API}/sales/followups/:id/send`, guard("sales.write", async ({ params, request }) => {
      const f = findF(String(params.id));
      if (!f) return problem(404, "follow-up not found", "NOT_FOUND");
      const b = (await request.json().catch(() => ({}))) as { artifact_hash?: string };
      if (!["approved", "failed", "sent"].includes(f.status)) {
        const code = ["drafted", "pending_approval", "changes_requested", "rejected"].includes(f.status) ? "APPROVAL_REQUIRED" : "ILLEGAL_TRANSITION";
        return problem(409, `follow-up is ${f.status}: an approved AP-FUP-SEND is required before sending`, code);
      }
      const q = quotationOf(f);
      if (f.status !== "sent" && q?.status !== "sent") return problem(409, "follow-up not needed", "FOLLOWUP_NOT_NEEDED");
      if (b.artifact_hash && b.artifact_hash !== hashOf(f)) return problem(409, "the message changed since it was shown; reload and re-approve", "ARTIFACT_CHANGED");
      return sendFup(f, me().id);
    })),
    http.get(`${API}/sales/followups/:id/authorisation`, guard("sales.read", ({ params }) => {
      const f = findF(String(params.id));
      if (!f) return problem(404, "follow-up not found", "NOT_FOUND");
      return HttpResponse.json({ followup_id: f.id, ...record(f.id, "FUP_SEND", f.approval_id, f.status, f.content_version, hashOf(f)) });
    })),

    // ---------------------------------------------------------------- S-3 supplier follow-ups
    http.get(`${API}/procurement/supplier-followups`, guard("procurement.read", ({ request }) => {
      const sp = new URL(request.url).searchParams;
      const xs = db.supplierFollowups.filter((f) => (["rfq_id", "po_id", "delay_id", "status"] as const).every((k) => !sp.get(k) || f[k] === sp.get(k))).map(sfuView);
      return HttpResponse.json({ items: xs, total: xs.length });
    })),
    http.get(`${API}/procurement/supplier-followups/:id`, guard("procurement.read", ({ params }) => {
      const f = findS(String(params.id));
      return f ? HttpResponse.json(sfuView(f)) : problem(404, "supplier follow-up not found", "NOT_FOUND");
    })),
    http.put(`${API}/procurement/supplier-followups/:id/draft`, guard("procurement.write", async ({ params, request }) => {
      const f = findS(String(params.id));
      if (!f) return problem(404, "supplier follow-up not found", "NOT_FOUND");
      if (request.headers.get("If-Match") !== String(f.row_version)) return problem(412, `row_version is ${f.row_version}`, "VERSION_CONFLICT");
      if (["sent", "cancelled"].includes(f.status)) return problem(409, `supplier follow-up is ${f.status}; it can no longer be edited`, "ILLEGAL_TRANSITION");
      const b = (await request.json()) as { subject: string; body: string };
      if (!b.subject?.trim() || !b.body?.trim()) return problem(422, "subject and body are required", "VALIDATION_FAILED");
      if (b.subject === f.subject && b.body === f.body) return HttpResponse.json(sfuView(f));
      supersede(f.approval_id, me().id, "message edited", c.now());
      Object.assign(f, { subject: b.subject, body: b.body, content_version: f.content_version + 1, status: "drafted", approval_id: null, row_version: f.row_version + 1, updated_by: me().id });
      audit(me().id, "supplier_followup.edited", "supplier_followup", f.id, { content_version: f.content_version }, c.now());
      save();
      return HttpResponse.json(sfuView(f));
    })),
    http.post(`${API}/procurement/supplier-followups/:id/request-approval`, guard("procurement.write", ({ params }) => {
      const f = findS(String(params.id));
      if (!f) return problem(404, "supplier follow-up not found", "NOT_FOUND");
      if (!["drafted", "changes_requested", "rejected"].includes(f.status)) return problem(409, `supplier follow-up is ${f.status}`, "ILLEGAL_TRANSITION");
      const v = sfuView(f);
      // Separation of duties (ADR-017): the editor of this exact text counts as a requester too.
      const editor = f.content_version > 1 && f.updated_by?.startsWith("USR") ? f.updated_by : null;
      const x = newApproval("AP-SUP-FUP-SEND", "supplier_followup", f, me().id, editor && editor !== me().id ? editor : null, { supplier_followup_id: f.id, content_version: f.content_version, to: v.to, subject: f.subject, body: f.body, attachments: [] }, { rfq_id: f.rfq_id ?? "", po_id: f.po_id ?? "", delay_id: f.delay_id ?? "", supplier_id: f.supplier_id }, c.now());
      Object.assign(f, { status: "pending_approval", approval_id: x.id, row_version: f.row_version + 1 });
      save();
      return HttpResponse.json({ supplier_followup_id: f.id, approval_id: x.id, content_version: f.content_version, artifact_hash: x.artifact_hash, required_roles: x.required_roles, expires_at: x.expires_at }, { status: 201 });
    })),
    http.post(`${API}/procurement/supplier-followups/:id/send`, guard("procurement.write", async ({ params, request }) => {
      const f = findS(String(params.id));
      if (!f) return problem(404, "supplier follow-up not found", "NOT_FOUND");
      const b = (await request.json().catch(() => ({}))) as { artifact_hash?: string };
      if (!["approved", "failed", "sent"].includes(f.status)) {
        const code = ["drafted", "pending_approval", "changes_requested", "rejected"].includes(f.status) ? "APPROVAL_REQUIRED" : "ILLEGAL_TRANSITION";
        return problem(409, `supplier follow-up is ${f.status}: an approved AP-SUP-FUP-SEND is required before sending`, code);
      }
      if (b.artifact_hash && b.artifact_hash !== hashOf(f)) return problem(409, "the message changed since it was shown; reload and re-approve", "ARTIFACT_CHANGED");
      return sendSfu(f, me().id);
    })),
    http.get(`${API}/procurement/supplier-followups/:id/authorisation`, guard("procurement.read", ({ params }) => {
      const f = findS(String(params.id));
      if (!f) return problem(404, "supplier follow-up not found", "NOT_FOUND");
      return HttpResponse.json({ supplier_followup_id: f.id, ...record(f.id, "SUP_FUP_SEND", f.approval_id, f.status, f.content_version, hashOf(f)) });
    })),
  ];
}

/**
 * Counterparty replied (backend: sales `_handle_reply` -> close_unsent "skipped"; procurement JOB-03 reconcile ->
 * "cancelled"). The mock applies it as soon as the simulated reply is delivered.
 */
export function commOnInbound(mailbox: string, from: string, actor: string, now: string) {
  if (mailbox === "sales") {
    for (const f of db.followups) {
      const q = quotationOf(f);
      if (q?.contact_email === from && ["scheduled", "drafted", "pending_approval", "approved", "changes_requested", "rejected", "failed"].includes(f.status)) {
        supersede(f.approval_id, actor, "customer replied", now);
        Object.assign(f, { status: "skipped", row_version: f.row_version + 1 });
      }
    }
  } else {
    for (const f of db.supplierFollowups) {
      if (f.kind === "rfq_reminder" && supplierEmail(f.supplier_id) === from && !["sent", "cancelled"].includes(f.status)) {
        supersede(f.approval_id, actor, "supplier responded", now);
        Object.assign(f, { status: "cancelled", row_version: f.row_version + 1 });
      }
    }
  }
  save();
}

/** PUT /policies/fault_injection in the mock keeps the counter across reloads (development-only policy). */
export function commSetFault(value: Record<string, unknown>) {
  state.faultSendFail = Number(value.mail_send_fail ?? 0) || 0;
  save();
}
