/**
 * MSW mirror of the S-5 policy API (agent-backend app/api/platform.py + app/platform/policies.py). Development and
 * tests only, NOT the authority. It keeps an append-only version list per policy, requires If-Match, a reason, and a
 * sign-off reference for approval/financial keys, splits write permission (policies.financial_write vs policies.write),
 * masks the margin floor for roles without cost visibility and runs a few of the backend's range checks.
 * State survives sign-in switches in the same tab (sessionStorage), like ./communications.ts.
 */
import { http, HttpResponse, type HttpResponseResolver } from "msw";
import type { PolicyVersionEntry, SessionUser } from "@/api/types";
import * as db from "./data";
import { commSetFault } from "./communications";

interface Ctx {
  API: string;
  guard: (perm: string | null, fn: HttpResponseResolver) => HttpResponseResolver;
  problem: (status: number, detail: string, code?: string) => Response;
  session: () => SessionUser | null;
  now: () => string;
}
interface Meta { version: number; row_version: number; effective_from: string; updated_by: string | null }

const FINANCIAL = new Set(["approval_bands", "approval_matrix", "communication_approvals", "approval_expiry_days", "quotation", "scoring_weights"]);
const UNVERSIONED = new Set(["fault_injection"]);
const KEY = "mock.policies";
const T0 = "2026-12-01T00:00:00Z";
const store = typeof sessionStorage === "undefined" ? null : sessionStorage;

const versions: Record<string, PolicyVersionEntry[]> = {};
const meta: Record<string, Meta> = {};
for (const [k, e] of Object.entries(db.policies)) {
  meta[k] = { version: 1, row_version: 1, effective_from: T0, updated_by: "system" };
  versions[k] = UNVERSIONED.has(k) ? [] : [{ key: k, version: 1, value: e.value, previous_value: null, effective_from: T0, reason: "system default (seed)", sign_off_ref: null, created_by: "system", created_at: T0, state: "active" }];
}
(() => {
  const raw = store?.getItem(KEY);
  if (!raw) return;
  const s = JSON.parse(raw) as { values: Record<string, Record<string, unknown>>; meta: Record<string, Meta>; versions: Record<string, PolicyVersionEntry[]> };
  for (const k of Object.keys(s.values)) if (db.policies[k]) db.policies[k] = { ...db.policies[k], value: s.values[k] };
  Object.assign(meta, s.meta);
  Object.assign(versions, s.versions);
})();
const save = () => store?.setItem(KEY, JSON.stringify({ values: Object.fromEntries(Object.entries(db.policies).map(([k, e]) => [k, e.value])), meta, versions }));

const can = (u: SessionUser | null, p: string) => !!u?.permissions.includes(p);
const seesMargin = (u: SessionUser | null) => can(u, "policies.margin_view"); // holders incl. platform_admin (ADR-025)
const mask = (k: string, v: Record<string, unknown> | null, u: SessionUser | null) => (v && k === "quotation" && !seesMargin(u) ? { ...v, min_margin_pct: null } : v);

function stateOf(k: string, v: PolicyVersionEntry, now: string): PolicyVersionEntry["state"] {
  if (v.version === meta[k].version) return "active";
  if (v.version > meta[k].version) return v.effective_from > now ? "scheduled" : "due";
  return "superseded";
}

function view(k: string, u: SessionUser | null, now: string) {
  const e = db.policies[k];
  const perm = FINANCIAL.has(k) ? "policies.financial_write" : "policies.write";
  const next = versions[k].filter((v) => v.version > meta[k].version).sort((a, b) => b.version - a.version)[0];
  return {
    key: k, value: mask(k, e.value, u), description: e.description, financial: FINANCIAL.has(k), version: meta[k].version, effective_from: meta[k].effective_from,
    row_version: meta[k].row_version, updated_by: meta[k].updated_by, updated_at: meta[k].effective_from, can_edit: can(u, perm), edit_permission: perm,
    masked: k === "quotation" && !seesMargin(u), requires_sign_off: FINANCIAL.has(k), versioned: !UNVERSIONED.has(k),
    scheduled: next && next.effective_from > now ? { version: next.version, effective_from: next.effective_from, created_by: next.created_by } : null,
  };
}

/** A few of the backend checks, so the forms can be exercised; the backend validates everything. */
function invalid(k: string, v: Record<string, unknown>): string | null {
  if (k === "approval_bands") {
    const b1 = Number(v.B1_max), b2 = Number(v.B2_max);
    if (!(b1 > 0) || !(b2 > 0)) return "approval_bands: band limits must be greater than zero";
    if (b1 >= b2) return "approval_bands: B1_max must be below B2_max (bands may not overlap)";
  }
  if (k === "scoring_weights" && Object.values(v).reduce<number>((s, x) => s + Number(x), 0) !== 100) return "weights must be non-negative and sum to 100";
  if (k === "quotation" && !(Number(v.min_margin_pct) >= 0 && Number(v.min_margin_pct) < 100)) return "quotation: min_margin_pct must be from 0 to below 100";
  if (k === "approval_expiry_days" && !(Number(v.days) >= 1 && Number(v.days) <= 30)) return "approval_expiry_days: days must be a whole number from 1 to 30";
  return null;
}

export function policyHandlers(c: Ctx) {
  const { API, guard, problem } = c;
  const visible = () => Object.keys(db.policies);
  return [
    http.get(`${API}/policies`, guard("policies.read", () => HttpResponse.json(Object.fromEntries(visible().map((k) => [k, view(k, c.session(), c.now())]))))),
    http.get(`${API}/policies/:key/versions`, guard("policies.read", ({ params }) => {
      const k = String(params.key);
      if (!db.policies[k]) return problem(404, "unknown policy", "NOT_FOUND");
      const u = c.session();
      const items = [...versions[k]].reverse().map((v) => ({ ...v, value: mask(k, v.value, u)!, previous_value: mask(k, v.previous_value, u), state: stateOf(k, v, c.now()) }));
      return HttpResponse.json({ key: k, items, total: items.length });
    })),
    http.put(`${API}/policies/:key`, guard("policies.read", async ({ params, request }) => {
      const k = String(params.key);
      if (!db.policies[k]) return problem(404, "unknown policy", "NOT_FOUND");
      const u = c.session()!;
      const perm = FINANCIAL.has(k) ? "policies.financial_write" : "policies.write";
      if (!can(u, perm)) return problem(403, `requires ${perm}`, "FORBIDDEN");
      const b = (await request.json()) as { value: Record<string, unknown>; reason?: string | null; sign_off_ref?: string | null; effective_from?: string | null };
      const bad = invalid(k, b.value);
      if (bad) return problem(422, bad, k === "scoring_weights" ? "WEIGHTS_INVALID" : "POLICY_INVALID");
      if (UNVERSIONED.has(k)) {
        db.policies[k] = { ...db.policies[k], value: b.value };
        if (k === "fault_injection") commSetFault(b.value);
        save();
        return HttpResponse.json(view(k, u, c.now()));
      }
      const im = request.headers.get("If-Match");
      if (im === null) return problem(428, "If-Match header with row_version is required", "PRECONDITION_REQUIRED");
      if (im !== String(meta[k].row_version)) return problem(412, `row_version is ${meta[k].row_version}`, "VERSION_CONFLICT");
      if (!b.reason?.trim()) return problem(422, "a reason is required for every policy change (UI-PL-06)", "REASON_REQUIRED");
      if (FINANCIAL.has(k) && !b.sign_off_ref?.trim()) return problem(422, "record the sponsor / Finance sign-off reference for this change", "SIGN_OFF_REQUIRED");
      const now = c.now();
      const eff = b.effective_from ? new Date(b.effective_from).toISOString() : now;
      if (eff < new Date(Date.parse(now) - 120_000).toISOString()) return problem(422, "effective_from cannot be in the past", "EFFECTIVE_IN_PAST");
      const last = versions[k][versions[k].length - 1];
      const pv: PolicyVersionEntry = { key: k, version: (last?.version ?? 0) + 1, value: b.value, previous_value: last?.value ?? null, effective_from: eff, reason: b.reason.trim(), sign_off_ref: b.sign_off_ref?.trim() || null, created_by: u.id, created_at: now, state: "active" };
      versions[k].push(pv);
      const applied = eff <= now;
      if (applied) {
        db.policies[k] = { ...db.policies[k], value: b.value };
        meta[k] = { version: pv.version, row_version: meta[k].row_version + 1, effective_from: eff, updated_by: u.id };
      }
      db.audit.unshift({ id: 20_000 + versions[k].length, ts: now, actor: u.id, actor_type: "user", action: applied ? "policy.update" : "policy.scheduled", entity_type: "policy", entity_id: k, details: { version: pv.version, reason: pv.reason, sign_off_ref: pv.sign_off_ref }, trace_id: null, ip: null, prev_hash: "mock", hash: "mock" });
      save();
      return HttpResponse.json({ ...view(k, u, now), written_version: pv.version, applied });
    })),
  ];
}
