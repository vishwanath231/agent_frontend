// Stage 3 route migration (docs/route-migration.md). Retired routes redirect to the view, tab or dialog that now hosts
// them, keeping record ids and query parameters, so links stored in notifications, audit entries, bookmarks and e-mails
// keep working. Redirects live inside the protected layout and every target route has its own permission guard, so a
// redirect can never open a screen the user could not open directly. Remove after one release (P-05 §8 links excepted).
import { Navigate, useLocation, useParams } from "react-router-dom";
import { AppLoader } from "@/components/feedback/app-loader";
import { ErrorState } from "@/components/feedback/states";
import { Page } from "@/components/layout/page";
import { useFollowup } from "@/features/sales/api/sales-queries";
import { useSupplierFollowup } from "@/features/procurement/api/procurement-queries";

type Params = Readonly<Record<string, string | undefined>>;

/** `path` plus the current query parameters, minus `drop`, with `set` applied on top (`null` removes). */
export function withQuery(path: string, current: URLSearchParams, set: Record<string, string | null> = {}, drop: string[] = []): string {
  const [base, own = ""] = path.split("?");
  const next = new URLSearchParams(current);
  for (const k of drop) next.delete(k);
  for (const [k, v] of new URLSearchParams(own)) next.set(k, v);
  for (const [k, v] of Object.entries(set)) {
    if (v === null) next.delete(k);
    else next.set(k, v);
  }
  const qs = next.toString();
  return qs ? `${base}?${qs}` : base;
}

/** Redirect whose target is computed from the route params and the query string. Query parameters are carried over. */
export function Redirect({ to }: { to: (params: Params, sp: URLSearchParams) => string }) {
  const params = useParams();
  const { search } = useLocation();
  return <Navigate to={to(params, new URLSearchParams(search))} replace />;
}

// ----------------------------------------------------------------- target rules (exported for unit tests)

/** /sales/communications (UI-SA-08) → the quotation follow-ups. */
export function salesCommunications(sp: URLSearchParams): string {
  const id = sp.get("id");
  if (id) return `/sales/followups/${encodeURIComponent(id)}`;
  if (sp.get("tab") === "quotes") return withQuery("/sales/quotations?view=awaiting_approval", sp, {}, ["tab", "id"]);
  return withQuery("/sales/quotations?view=followups", sp, { fstate: sp.get("tab") === "done" ? "done" : null }, ["tab", "id"]);
}

/** /sales/activity?entity=X (UI-SA-09) → the record's own activity. */
export function salesActivity(sp: URLSearchParams): string {
  const e = sp.get("entity") ?? "";
  if (/^ENQ-/i.test(e)) return `/sales/enquiries/${e}`;
  if (/^QUO-/i.test(e)) return `/sales/quotations/${e}`;
  if (/^CUST-/i.test(e)) return `/sales/customers/${e}?tab=activity`;
  return "/sales/reports?report=activity";
}

/** /procurement/tracking (UI-PR-12) → Purchase orders, Open or Late / delays view. */
export function procurementTracking(sp: URLSearchParams): string {
  return withQuery(`/procurement/purchase-orders?view=${sp.get("tab") === "delays" ? "delays" : "open"}`, sp, {}, ["tab"]);
}

/** /procurement/communications (UI-PR-13) → the follow-up's record, the thread, or the purchase mailbox. */
export function procurementCommunications(sp: URLSearchParams): string {
  const fup = sp.get("fup");
  if (fup) return `/procurement/supplier-followups/${encodeURIComponent(fup)}`;
  const thread = sp.get("thread");
  if (thread) return thread.startsWith("THR") ? `/platform/mail/threads/${thread}` : `/platform/mail/${thread}`;
  if (sp.get("tab") === "followups") return "/procurement/rfqs?view=open";
  return `/platform/mail?mb_f=${encodeURIComponent(JSON.stringify([{ id: "mailbox", value: "purchase" }]))}`;
}

/** Agent monitor `?tab=usage` (the Stage 3 interim home of PROPOSED-OPS-COST) → Operations & cost, restored as its own
 *  screen. The AI usage tab's prefixed keys go back to the page's own keys; run-log filters open the Usage history tab. */
export function agentMonitorUsage(sp: URLSearchParams): string {
  const out = new URLSearchParams();
  const map: [string, string][] = [["udays", "days"], ["uq", "q"], ["uagent", "agent"], ["ustatus", "status"], ["upage", "page"], ["usize", "size"]];
  for (const [from, to] of map) {
    const v = sp.get(from);
    if (v) out.set(to, v);
  }
  const history = ["q", "agent", "status", "page", "size"].some((k) => out.has(k));
  out.set("tab", history ? "history" : "cost");
  return `/platform/operations?${out.toString()}`;
}

// ----------------------------------------------------------------- resolvers (the old link lacks the parent record id)

function Resolving({ error, retry }: { error: unknown; retry: () => void }) {
  return error ? <Page><ErrorState error={error} onRetry={retry} /></Page> : <AppLoader />;
}

/** /sales/followups/:id (backend notification link) → /sales/quotations/{quotation}?tab=followups&fup={id}. */
export function SalesFollowupResolver() {
  const { id = "" } = useParams();
  const q = useFollowup(id);
  if (q.data) return <Navigate to={`/sales/quotations/${q.data.quotation_id}?tab=followups&fup=${encodeURIComponent(id)}`} replace />;
  return <Resolving error={q.error} retry={() => void q.refetch()} />;
}

/** /procurement/supplier-followups/:id → the RFQ's Reminders tab or the PO's Follow-ups tab. */
export function SupplierFollowupResolver() {
  const { id = "" } = useParams();
  const q = useSupplierFollowup(id);
  const f = q.data;
  if (f?.rfq_id) return <Navigate to={`/procurement/rfqs/${f.rfq_id}?tab=reminders&fup=${encodeURIComponent(id)}`} replace />;
  if (f?.po_id) return <Navigate to={`/procurement/purchase-orders/${f.po_id}?tab=followups&fup=${encodeURIComponent(id)}`} replace />;
  if (f) return <Navigate to="/procurement/rfqs" replace />;
  return <Resolving error={q.error} retry={() => void q.refetch()} />;
}
