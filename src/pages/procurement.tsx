// AG-04 Procurement & Supplier screens.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, newKey } from "../api";
import { useAuth } from "../auth";
import {
  Badge, Button, DataTable, Empty, Field, Guard, Json, KV, Modal, Notice, Page, SearchSelect, Section, Sim, Tabs, d, dt, inr, num,
  useAction, useApi,
} from "../ui";

export function Shortages() {
  const q = useApi("/api/v1/procurement/shortages");
  return (
    <Page title="Material shortages" sub="Raised by AG-03 (inventory stub) from BOM explosion; each one becomes a purchase requisition." actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            empty="No shortages."
            cols={[
              { key: "id", label: "Shortage" },
              { key: "item_id", label: "Item" },
              { key: "required_qty", label: "Required", render: (r) => `${num(r.required_qty)} ${r.uom}` },
              { key: "available_qty", label: "Available", render: (r) => num(r.available_qty) },
              { key: "shortage_qty", label: "Shortage", render: (r) => <b>{num(r.shortage_qty)} {r.uom}</b> },
              { key: "need_by", label: "Need by", render: (r) => d(r.need_by) },
              { key: "demand_ref", label: "Demand", render: (r) => <>{r.demand_ref} <Badge>{r.demand_status}</Badge></> },
              { key: "pr_id", label: "PR", render: (r) => (r.pr_id ? <Link to={`/procurement/requisitions/${r.pr_id}`}>{r.pr_id}</Link> : "—") },
              { key: "data_mode", label: "", render: (r) => <Sim mode={r.data_mode} /> },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

function useItemOptions(filter?: (i: any) => boolean) {
  const items = useApi("/api/v1/procurement/items");
  return useMemo(
    () => (items.data?.items || []).filter(filter || (() => true)).map((i: any) => ({ value: i.id, label: i.description, hint: `${i.item_type} · ${i.uom}` })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items.data],
  );
}

export function Requisitions() {
  const { can } = useAuth();
  const q = useApi("/api/v1/procurement/requisitions");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ item_id: null, qty: "", need_by: "", reason: "" });
  const act = useAction();
  const opts = useItemOptions((i) => i.make_or_buy === "buy");
  return (
    <Page title="Purchase requisitions" actions={<>{can("procurement.write") && <Button kind="primary" onClick={() => setOpen(true)}>New manual PR</Button>}<Button onClick={q.reload}>Refresh</Button></>}>
      {act.view}
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "PR", render: (r) => <Link to={`/procurement/requisitions/${r.id}`}>{r.id}</Link> },
              { key: "lines", label: "Item", render: (r) => r.lines?.map((l: any) => `${l.item_id} × ${num(l.qty)} ${l.uom}`).join(", ") },
              { key: "need_by", label: "Need by", render: (r) => d(r.lines?.[0]?.need_by) },
              { key: "source", label: "Source" },
              { key: "demand_status", label: "Demand", render: (r) => <Badge>{r.demand_status}</Badge> },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "rfqs", label: "RFQs", render: (r) => r.rfqs?.map((x: any) => <Link key={x.id} to={`/procurement/rfqs/${x.id}`} className="mr-1">{x.id}</Link>) },
            ]}
          />
        )}
      </Guard>
      {open && (
        <Modal title="New manual purchase requisition" onClose={() => setOpen(false)}>
          <Field label="Item"><SearchSelect options={opts} value={f.item_id} onChange={(v) => setF({ ...f, item_id: v })} /></Field>
          <Field label="Quantity"><input value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
          <Field label="Need by"><input type="date" value={f.need_by} onChange={(e) => setF({ ...f, need_by: e.target.value })} /></Field>
          <Field label="Reason"><input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button kind="primary" disabled={!f.item_id || !f.qty || !f.need_by || !f.reason} onClick={async () => {
              if (await act.run(() => api.post("/api/v1/procurement/requisitions", f, { idempotencyKey: newKey() }), "Requisition submitted; AG-04 is validating it.")) {
                setOpen(false); setF({ item_id: null, qty: "", need_by: "", reason: "" }); setTimeout(q.reload, 1500);
              }
            }}>Create</Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

export function RequisitionDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/procurement/requisitions/${id}`);
  return (
    <Guard q={q}>
      {(pr: any) => (
        <Page title={`Requisition ${pr.id}`} sub={<><Badge>{pr.status}</Badge> · demand <Badge>{pr.demand_status}</Badge> {pr.demand_ref}</>} actions={<Button onClick={q.reload}>Refresh</Button>}>
          {pr.missing_fields?.length > 0 && <Notice>Missing: {pr.missing_fields.join(", ")}</Notice>}
          <Section title="Lines">
            <DataTable rows={pr.lines} filter={false} cols={[{ key: "item_id", label: "Item" }, { key: "shortage_qty", label: "Shortage", render: (l) => num(l.shortage_qty) }, { key: "qty", label: "PR qty", render: (l) => <b>{num(l.qty)} {l.uom}</b> }, { key: "need_by", label: "Need by", render: (l) => d(l.need_by) }, { key: "spec", label: "Spec" }]} />
          </Section>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Section title="How the quantity was calculated">
              {pr.calculation?.sizing && <KV rows={[["Formula", pr.calculation.sizing.formula], ["Shortage", pr.calculation.sizing.shortage], ["MOQ", pr.calculation.sizing.moq], ["Lot size", pr.calculation.sizing.lot_size], ["PR quantity", <b>{pr.calculation.sizing.pr_qty}</b>]]} />}
              {pr.calculation?.shortage && <div className="mt-2"><Json value={pr.calculation.shortage} /></div>}
            </Section>
            <Section title="Validation checks">
              <DataTable rows={(pr.validation?.checks || []).map((c: any, i: number) => ({ id: i, ...c }))} filter={false} cols={[{ key: "check", label: "Check" }, { key: "ok", label: "Result", render: (c) => (c.ok ? <Badge tone="green">pass</Badge> : <Badge tone="red">fail</Badge>) }, { key: "detail", label: "Detail" }]} />
            </Section>
          </div>
          <Section title="RFQs and workflow">
            <KV rows={[["RFQs", pr.rfqs?.length ? pr.rfqs.map((r: any) => <Link key={r.id} className="mr-2" to={`/procurement/rfqs/${r.id}`}>{r.id} ({r.status})</Link>) : "—"],
              ["Workflow", pr.workflow ? <Link to={`/workflows/${pr.workflow.id}`}>{pr.workflow.id} · {pr.workflow.status} · {pr.workflow.current_step}</Link> : "—"]]} />
          </Section>
        </Page>
      )}
    </Guard>
  );
}

export function Rfqs() {
  const q = useApi("/api/v1/procurement/rfqs");
  return (
    <Page title="Requests for quotation" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "RFQ", render: (r) => <Link to={`/procurement/rfqs/${r.id}`}>{r.id}</Link> },
              { key: "item_id", label: "Item", render: (r) => `${r.item_id} × ${num(r.qty)} ${r.uom}` },
              { key: "need_by", label: "Need by", render: (r) => d(r.need_by) },
              { key: "due_date", label: "Reply by", render: (r) => d(r.due_date) },
              { key: "suppliers", label: "Suppliers", render: (r) => r.suppliers.map((s: any) => s.supplier_id).join(", ") },
              { key: "quotations", label: "Quotes", render: (r) => r.quotations.length },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "comparison_id", label: "Comparison", render: (r) => (r.comparison_id ? <Link to={`/procurement/comparisons/${r.comparison_id}`}>{r.comparison_id}</Link> : "—") },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function RfqDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/procurement/rfqs/${id}`);
  const sups = useApi("/api/v1/procurement/suppliers");
  const act = useAction();
  const [add, setAdd] = useState<{ supplier_id: string | null; exception_reason: string }>({ supplier_id: null, exception_reason: "" });
  const opts = useMemo(() => (sups.data?.items || []).map((s: any) => ({ value: s.id, label: s.name, hint: s.approved ? "approved" : "NOT approved" })), [sups.data]);
  return (
    <Guard q={q}>
      {(r: any) => {
        const editable = can("procurement.write") && ["draft", "pending_approval"].includes(r.status);
        const chosen = (sups.data?.items || []).find((s: any) => s.id === add.supplier_id);
        return (
          <Page
            title={`RFQ ${r.id} v${r.version}`}
            sub={<><Badge>{r.status}</Badge> · {r.item_id} × {num(r.qty)} {r.uom} · need by {d(r.need_by)} · reply by {d(r.due_date)}</>}
            actions={
              <>
                {r.approval_id && <Link className="border rounded px-2.5 py-1 bg-white" to={`/approvals/${r.approval_id}`}>Approval {r.approval_id}</Link>}
                {r.comparison_id && <Link className="border rounded px-2.5 py-1 bg-white" to={`/procurement/comparisons/${r.comparison_id}`}>Comparison {r.comparison_id}</Link>}
                {can("procurement.write") && r.status === "draft" && (
                  <Button kind="primary" onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/rfqs/${r.id}/submit-send`); q.reload(); }, "Supplier list confirmed; AP-RFQ-SEND approval requested.")}>Confirm list &amp; request approval</Button>
                )}
                {can("procurement.write") && r.status === "open" && (
                  <>
                    <Button onClick={() => act.run(async () => { const x = await api.post(`/api/v1/procurement/rfqs/${r.id}/retry-send`); q.reload(); if (!x.resumed) throw new Error("No failed send is waiting for a retry."); }, "Send retried.")}>Retry failed sends</Button>
                    <Button onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/rfqs/${r.id}/close-collection`); q.reload(); }, "Collection closed; comparing the quotes received.")}>Close collection &amp; compare</Button>
                  </>
                )}
                <Button onClick={q.reload}>Refresh</Button>
              </>
            }
          >
            {act.view}
            <Section title="Suppliers">
              <DataTable
                rows={r.suppliers}
                filter={false}
                cols={[
                  { key: "supplier_id", label: "Supplier", render: (s) => <Link to={`/procurement/suppliers/${s.supplier_id}`}>{s.supplier_name}</Link> },
                  { key: "approved", label: "Approved", render: (s) => (s.approved ? <Badge tone="green">yes</Badge> : <Badge tone="red">no</Badge>) },
                  { key: "exception_reason", label: "Exception reason" },
                  { key: "status", label: "Status", render: (s) => <Badge>{s.status}</Badge> },
                  { key: "sent_at", label: "Sent", render: (s) => dt(s.sent_at) },
                  { key: "reminders_sent", label: "Reminders" },
                  { key: "x", label: "", render: (s) => (editable ? <Button onClick={() => act.run(async () => { await api.del(`/api/v1/procurement/rfqs/${r.id}/suppliers/${s.supplier_id}`); q.reload(); })}>Remove</Button> : null) },
                ]}
              />
              {editable && (
                <div className="flex gap-2 items-end mt-3 flex-wrap">
                  <Field label="Add supplier"><SearchSelect options={opts} value={add.supplier_id} onChange={(v) => setAdd({ ...add, supplier_id: v })} /></Field>
                  {chosen && !chosen.approved && <Field label="Exception reason (unapproved supplier)"><input className="w-72" value={add.exception_reason} onChange={(e) => setAdd({ ...add, exception_reason: e.target.value })} /></Field>}
                  <Button disabled={!add.supplier_id} onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/rfqs/${r.id}/suppliers`, { supplier_id: add.supplier_id, exception_reason: add.exception_reason || null }); setAdd({ supplier_id: null, exception_reason: "" }); q.reload(); })}>Add</Button>
                </div>
              )}
            </Section>
            <Section title="Quotations received">
              <DataTable rows={r.quotations} empty="No supplier quotations yet." cols={sqCols} />
            </Section>
            {r.suppliers[0]?.email_body && (
              <Section title="RFQ email (as sent / to be sent)">
                <pre className="text-xs whitespace-pre-wrap bg-slate-50 border rounded p-2">{r.suppliers[0].email_subject}{"\n\n"}{r.suppliers[0].email_body}</pre>
              </Section>
            )}
          </Page>
        );
      }}
    </Guard>
  );
}

const sqCols = [
  { key: "id", label: "Quote", render: (s: any) => <Link to={`/procurement/quotes/${s.id}`}>{s.id}</Link> },
  { key: "supplier_id", label: "Supplier" },
  { key: "source_type", label: "Source", render: (s: any) => <Badge>{s.source_type}</Badge> },
  { key: "unit_price", label: "Unit price", render: (s: any) => inr(s.unit_price) },
  { key: "freight", label: "Freight", render: (s: any) => inr(s.freight) },
  { key: "total", label: "Total", render: (s: any) => inr(s.total) },
  { key: "landed_unit_cost", label: "Landed / unit", render: (s: any) => <b>{inr(s.landed_unit_cost)}</b> },
  { key: "lead_time_days", label: "Lead time", render: (s: any) => (s.lead_time_days != null ? `${s.lead_time_days} d` : "—") },
  { key: "payment_terms", label: "Payment" },
  { key: "spec_match", label: "Spec", render: (s: any) => <Badge tone={s.spec_match === "Y" ? "green" : "amber"}>{s.spec_match || "?"}</Badge> },
  { key: "status", label: "Status", render: (s: any) => <Badge>{s.status}</Badge> },
];

export function SupplierQuotes() {
  const q = useApi("/api/v1/procurement/supplier-quotations");
  return (
    <Page title="Supplier quotations" sub="Extracted by AG-04 from email bodies, PDF and Excel attachments; each value keeps its source location." actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>{(data: any) => <DataTable rows={data.items} cols={[{ key: "rfq_id", label: "RFQ", render: (s: any) => <Link to={`/procurement/rfqs/${s.rfq_id}`}>{s.rfq_id}</Link> }, ...sqCols]} />}</Guard>
    </Page>
  );
}

const SQ_FIELDS: [string, string][] = [["unit_price", "Unit price"], ["qty", "Quantity"], ["freight", "Freight"], ["other_charges", "Other charges"], ["tax_amount", "Tax amount"], ["total", "Total"], ["lead_time_days", "Lead time (days)"], ["payment_terms", "Payment terms"], ["valid_until", "Valid until"], ["spec_match", "Spec match (Y/partial/N)"], ["spec_deviation", "Spec deviation"]];

export function SupplierQuoteDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/procurement/supplier-quotations/${id}`);
  const act = useAction();
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  return (
    <Guard q={q}>
      {(s: any) => (
        <Page title={`Supplier quotation ${s.id}`} sub={<>{s.supplier_id} · RFQ <Link to={`/procurement/rfqs/${s.rfq_id}`}>{s.rfq_id}</Link> · <Badge>{s.status}</Badge> · source {s.source_type}</>} actions={<>{s.source_artifact_id && <a className="border rounded px-2.5 py-1 bg-white" href={`/api/v1/artifacts/${s.source_artifact_id}`}>Download source file</a>}<Button onClick={q.reload}>Refresh</Button></>}>
          {act.view}
          {s.conflicts?.length > 0 && <Notice>Conflicts: {s.conflicts.map((c: any) => `${c.field}: ${(c.values || []).join(" vs ")} ${c.note || ""}`).join("; ")}. Correct the values from the source document and record a note.</Notice>}
          {s.missing_fields?.length > 0 && <Notice>Missing: {s.missing_fields.join(", ")}</Notice>}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Section title="Extracted values" actions={can("procurement.write") && Object.keys(edit).length > 0 ? (
              <Button kind="primary" disabled={!note} onClick={() => act.run(async () => {
                const body: any = { note };
                for (const [k, v] of Object.entries(edit)) body[k] = k === "lead_time_days" ? Number(v) : v || null;
                await api.patch(`/api/v1/procurement/supplier-quotations/${s.id}`, body); setEdit({}); setNote(""); q.reload();
              }, "Review saved; landed cost and footing recomputed.")}>Save review</Button>
            ) : null}>
              <table>
                <thead><tr><th>Field</th><th>Value</th><th>Source location</th></tr></thead>
                <tbody>
                  {SQ_FIELDS.map(([k, label]) => (
                    <tr key={k}>
                      <td className="text-xs text-slate-500">{label}</td>
                      <td>{can("procurement.write") ? <input className="w-40" value={edit[k] ?? s[k] ?? ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /> : String(s[k] ?? "—")}</td>
                      <td className="text-xs text-slate-500">{s.field_sources?.[k] || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {can("procurement.write") && Object.keys(edit).length > 0 && <Field label="Review note (required)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
            </Section>
            <Section title="Landed cost">
              <KV rows={[["Landed per unit", <b>{inr(s.landed_unit_cost)}</b>], ["Formula", s.landed_components?.formula], ["Goods", inr(s.landed_components?.goods)], ["Freight", inr(s.landed_components?.freight)], ["Other", inr(s.landed_components?.other_charges)], ["GST (recoverable, excluded)", inr(s.landed_components?.gst_excluded_recoverable)]]} />
              {s.source_message && (
                <div className="mt-3">
                  <div className="text-xs text-slate-500 mb-1">Email from {s.source_message.from} (untrusted content)</div>
                  <pre className="text-xs whitespace-pre-wrap bg-slate-50 border rounded p-2 max-h-64 overflow-auto">{s.source_message.body_text}</pre>
                </div>
              )}
            </Section>
          </div>
        </Page>
      )}
    </Guard>
  );
}

export function ComparisonView() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/procurement/comparisons/${id}`);
  const act = useAction();
  const [pick, setPick] = useState<any>(null);
  const [form, setForm] = useState({ reason: "", exception_reason: "" });
  return (
    <Guard q={q}>
      {(c: any) => (
        <Page
          title={`Comparison ${c.id}`}
          sub={<>RFQ <Link to={`/procurement/rfqs/${c.rfq_id}`}>{c.rfq_id}</Link> · <Badge>{c.status}</Badge> · PR {c.pr?.id} demand <Badge>{c.pr?.demand_status}</Badge> · as of {dt(c.as_of)}</>}
          actions={<>{can("procurement.write") && c.status !== "selected" && <Button onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/comparisons/${c.id}/recompute`); q.reload(); }, "Recomputed.")}>Recompute</Button>}<Button onClick={q.reload}>Refresh</Button></>}
        >
          {act.view}
          {c.pr?.demand_status === "provisional" && <Notice>Demand is still provisional (customer order not confirmed). Selection and PO are blocked until the order is confirmed (OQ-12).</Notice>}
          <Section title="Recommendation">
            <KV rows={[["Recommended", c.recommended_supplier_id || "none"], ["Reasons", <ul className="list-disc ml-4">{(c.recommendation_reasons || []).map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>], ["Weights", Object.entries(c.weights || {}).map(([k, v]) => `${k} ${v}%`).join(" · ")], ["Selected", c.selected_supplier_id ? `${c.selected_supplier_id} — ${c.selection_reason}` : "—"], ["Selection approval", c.selection_approval_id ? <Link to={`/approvals/${c.selection_approval_id}`}>{c.selection_approval_id}</Link> : "—"]]} />
          </Section>
          <Section title="All quotations (none hidden)">
            <div className="overflow-auto">
              <table>
                <thead>
                  <tr><th>Rank</th><th>Supplier</th><th>Score</th><th>Price</th><th>Delivery</th><th>Quality</th><th>Spec</th><th>Reliability</th><th>Payment</th><th>Landed/unit</th><th>ETA</th><th>Terms</th><th>Flags</th><th>Eligible</th><th></th></tr>
                </thead>
                <tbody>
                  {c.rows.map((r: any) => (
                    <tr key={r.id} className={r.recommended ? "bg-green-50" : ""}>
                      <td>{r.rank ?? "—"}</td>
                      <td>{r.columns?.supplier} <span className="text-xs text-slate-400">{r.supplier_id}</span>{!r.columns?.approved && <Badge tone="red">unapproved</Badge>}</td>
                      <td><b>{r.total_score ?? "—"}</b></td>
                      {["price", "delivery", "quality", "spec", "reliability", "payment"].map((k) => <td key={k}>{r.scores?.criteria?.[k] ?? "—"}</td>)}
                      <td>{inr(r.columns?.landed_cost)}</td>
                      <td>{d(r.columns?.eta)}</td>
                      <td className="text-xs">{r.columns?.payment_terms}</td>
                      <td>{(r.risk_flags || []).map((f: string) => <Badge key={f} tone="amber">{f}</Badge>)}</td>
                      <td>{r.eligible ? <Badge tone="green">yes</Badge> : <span title={r.ineligible_reason}><Badge tone="red">no</Badge></span>}</td>
                      <td>{can("procurement.select") && c.status !== "selected" && <Button onClick={() => { setPick(r); setForm({ reason: "", exception_reason: "" }); }}>Select</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {c.no_response?.length > 0 && <Notice>No quotation received from: {c.no_response.map((n: any) => n.supplier_id).join(", ")}</Notice>}
          </Section>
          {pick && (
            <Modal title={`Select ${pick.columns?.supplier}`} onClose={() => setPick(null)}>
              {!pick.recommended && <Notice>This is not the recommended supplier. Your reason is shown to the approver.</Notice>}
              <Field label="Reason (required)"><textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
              {!pick.eligible && <Field label="Exception reason (unapproved / ineligible supplier, PR-BR-06)"><textarea value={form.exception_reason} onChange={(e) => setForm({ ...form, exception_reason: e.target.value })} /></Field>}
              <div className="flex justify-end gap-2">
                <Button onClick={() => setPick(null)}>Cancel</Button>
                <Button kind="primary" disabled={!form.reason} onClick={async () => { if (await act.run(() => api.post(`/api/v1/procurement/comparisons/${c.id}/selection`, { supplier_quotation_id: pick.supplier_quotation_id, reason: form.reason, exception_reason: form.exception_reason || null }), "Selection submitted for approval (AP-SUP-SELECT).")) { setPick(null); q.reload(); } }}>Submit selection</Button>
              </div>
            </Modal>
          )}
        </Page>
      )}
    </Guard>
  );
}

export function PurchaseOrders() {
  const q = useApi("/api/v1/procurement/purchase-orders");
  return (
    <Page title="Purchase orders" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "PO", render: (r) => <Link to={`/procurement/purchase-orders/${r.id}`}>{r.id}</Link> },
              { key: "supplier_name", label: "Supplier" },
              { key: "grand_total", label: "Total", render: (r) => inr(r.grand_total) },
              { key: "need_by", label: "Need by", render: (r) => d(r.need_by) },
              { key: "committed_date", label: "Committed", render: (r) => d(r.committed_date) },
              { key: "eta", label: "ETA", render: (r) => d(r.eta) },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "erp_ref", label: "ERP ref", render: (r) => <>{r.erp_ref || "—"} {r.erp_ref?.startsWith("SIM-") && <Sim mode="simulated" />}</> },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function PoDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/procurement/purchase-orders/${id}`);
  const act = useAction();
  const [conf, setConf] = useState({ eta: "", note: "" });
  const [grn, setGrn] = useState({ qty: "", note: "" });
  return (
    <Guard q={q}>
      {(p: any) => (
        <Page
          title={`Purchase order ${p.id} v${p.version}`}
          sub={<>{p.supplier_name} · <Badge>{p.status}</Badge> · hash {p.content_hash?.slice(0, 12)}…</>}
          actions={
            <>
              <a className="border rounded px-2.5 py-1 bg-white" href={`/api/v1/procurement/purchase-orders/${p.id}/pdf`} target="_blank" rel="noreferrer">PO PDF</a>
              {p.approval_id && <Link className="border rounded px-2.5 py-1 bg-white" to={`/approvals/${p.approval_id}`}>Approval {p.approval_id}</Link>}
              {can("procurement.write") && p.status === "approved" && <Button kind="primary" onClick={() => act.run(async () => { const r = await api.post(`/api/v1/procurement/purchase-orders/${p.id}/retry-send`); q.reload(); if (!r.resumed) throw new Error("No send is waiting for a retry."); }, "Send retried.")}>Retry send</Button>}
              <Button onClick={q.reload}>Refresh</Button>
            </>
          }
        >
          {act.view}
          <Section title="Lines">
            <DataTable rows={p.lines} filter={false} cols={[{ key: "line_no", label: "#" }, { key: "item_id", label: "Item" }, { key: "description", label: "Description" }, { key: "qty", label: "Qty", render: (l) => `${num(l.qty)} ${l.uom}` }, { key: "unit_price", label: "Rate", render: (l) => inr(l.unit_price) }, { key: "amount", label: "Amount", render: (l) => inr(l.amount) }]} />
            <div className="flex justify-end mt-2"><KV rows={[["Subtotal", inr(p.subtotal)], ["Freight", inr(p.freight)], ["GST", inr(p.tax_total)], ["Grand total", <b>{inr(p.grand_total)}</b>]]} /></div>
          </Section>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Section title="Delivery">
              <KV rows={[["Need by", d(p.need_by)], ["Committed", d(p.committed_date)], ["ETA", d(p.eta)], ["Delivery place", p.delivery_place], ["Payment terms", p.payment_terms], ["Sent", dt(p.sent_at)], ["ERP reference", <>{p.erp_ref || "—"} {p.erp_ref?.startsWith("SIM-") && <Sim mode="simulated" />}</>], ["Comparison", <Link to={`/procurement/comparisons/${p.comparison_id}`}>{p.comparison_id}</Link>]]} />
              {can("procurement.write") && ["sent", "confirmed", "unconfirmed", "delayed"].includes(p.status) && (
                <div className="flex gap-2 items-end mt-3 flex-wrap">
                  <Field label="Confirmed ETA (phone / other channel)"><input type="date" value={conf.eta} onChange={(e) => setConf({ ...conf, eta: e.target.value })} /></Field>
                  <Field label="Note"><input value={conf.note} onChange={(e) => setConf({ ...conf, note: e.target.value })} /></Field>
                  <Button disabled={!conf.eta || !conf.note} onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/purchase-orders/${p.id}/confirmation`, conf); q.reload(); }, "Confirmation recorded.")}>Record</Button>
                </div>
              )}
              {can("procurement.grn") && ["sent", "confirmed", "delayed"].includes(p.status) && (
                <div className="flex gap-2 items-end mt-3 flex-wrap">
                  <Field label="Goods received qty (simulated GRN)"><input className="w-24" value={grn.qty} onChange={(e) => setGrn({ ...grn, qty: e.target.value })} /></Field>
                  <Field label="Note"><input value={grn.note} onChange={(e) => setGrn({ ...grn, note: e.target.value })} /></Field>
                  <Button disabled={!grn.qty} onClick={() => act.run(async () => { await api.post(`/api/v1/procurement/purchase-orders/${p.id}/grn`, grn); q.reload(); }, "GRN recorded (simulated).")}>Post GRN</Button>
                </div>
              )}
            </Section>
            <Section title="Confirmations and delays">
              <DataTable rows={p.confirmations} filter={false} empty="No confirmation yet." cols={[{ key: "kind", label: "Kind" }, { key: "eta", label: "ETA", render: (c) => d(c.eta) }, { key: "created_at", label: "Recorded", render: (c) => dt(c.created_at) }, { key: "source_message_id", label: "Source", render: (c) => (c.source_message_id ? <Link to={`/mail/${c.source_message_id}`}>{c.source_message_id}</Link> : c.note || "manual") }]} />
              {p.delays?.length > 0 && <div className="mt-2"><DataTable rows={p.delays} filter={false} cols={[{ key: "id", label: "Delay", render: (x) => <Link to={`/procurement/delays/${x.id}`}>{x.id}</Link> }, { key: "new_eta", label: "New ETA", render: (x) => d(x.new_eta) }, { key: "slip_days", label: "Slip (days)" }, { key: "severity", label: "Severity", render: (x) => <Badge>{x.severity}</Badge> }]} /></div>}
            </Section>
          </div>
        </Page>
      )}
    </Guard>
  );
}

export function Delays() {
  const q = useApi("/api/v1/procurement/delays");
  return (
    <Page title="Supplier delays" sub="WF-04: ETA later than committed date; impact on customer orders is notified to sales." actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} empty="No delays." cols={[{ key: "id", label: "Delay", render: (r) => <Link to={`/procurement/delays/${r.id}`}>{r.id}</Link> }, { key: "po_id", label: "PO", render: (r) => <Link to={`/procurement/purchase-orders/${r.po_id}`}>{r.po_id}</Link> }, { key: "committed_date", label: "Committed", render: (r) => d(r.committed_date) }, { key: "new_eta", label: "New ETA", render: (r) => d(r.new_eta) }, { key: "slip_days", label: "Slip (days)" }, { key: "severity", label: "Severity", render: (r) => <Badge>{r.severity}</Badge> }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }]} />
        )}
      </Guard>
    </Page>
  );
}

export function DelayDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/procurement/delays/${id}`);
  return (
    <Guard q={q}>
      {(x: any) => (
        <Page title={`Delay ${x.id}`} sub={<>PO <Link to={`/procurement/purchase-orders/${x.po_id}`}>{x.po_id}</Link> · <Badge>{x.severity}</Badge> · slip {x.slip_days} days</>}>
          <Section title="Business impact">
            <KV rows={[["Committed", d(x.committed_date)], ["New ETA", d(x.new_eta)], ["Impact", x.affected?.business_impact], ["Affected orders", (x.affected?.orders || []).map((o: any) => o.enquiry_id || o.id).join(", ") || "—"]]} />
            {x.affected?.alternatives && <div className="mt-2"><Json value={x.affected.alternatives} /></div>}
          </Section>
          <Section title="Draft message to supplier (not sent automatically)">
            <pre className="text-xs whitespace-pre-wrap bg-slate-50 border rounded p-2">{x.followup_draft || "—"}</pre>
          </Section>
        </Page>
      )}
    </Guard>
  );
}

export function Suppliers() {
  const q = useApi("/api/v1/procurement/suppliers");
  return (
    <Page title="Suppliers">
      <Guard q={q}>
        {(data: any) => (
          <DataTable rows={data.items} cols={[{ key: "id", label: "Supplier", render: (r) => <Link to={`/procurement/suppliers/${r.id}`}>{r.id}</Link> }, { key: "name", label: "Name" }, { key: "city", label: "City" }, { key: "approved", label: "Approved", render: (r) => (r.approved ? <Badge tone="green">yes</Badge> : <Badge tone="red">no</Badge>) }, { key: "otd_pct", label: "OTD 12m", render: (r) => (r.otd_pct ? `${r.otd_pct} %` : "no history") }, { key: "incidents_12m", label: "Quality incidents 12m" }, { key: "payment_terms_days", label: "Credit days" }]} />
        )}
      </Guard>
    </Page>
  );
}

export function SupplierDetail() {
  const { id } = useParams();
  const q = useApi(`/api/v1/procurement/suppliers/${id}`);
  const [tab, setTab] = useState("items");
  return (
    <Guard q={q}>
      {(s: any) => (
        <Page title={s.name} sub={<>{s.id} · {s.approved ? <Badge tone="green">approved</Badge> : <Badge tone="red">not approved</Badge>}</>}>
          <Section title="Performance (computed from purchase history)">
            {s.performance ? <KV rows={[["On-time delivery", s.performance.otd_pct ? `${s.performance.otd_pct} % (${s.performance.on_time}/${s.performance.due})` : "no history"], ["Quality incidents 12m", s.performance.incidents_12m], ["Open incidents", s.performance.open_incidents], ["Computed", dt(s.performance.computed_at)]]} /> : <Empty>No history.</Empty>}
          </Section>
          <Tabs value={tab} onChange={setTab} tabs={[["items", "Items"], ["history", "Recent purchases"], ["incidents", "Quality incidents"], ["pos", "Purchase orders"], ["mail", "Messages"]]} />
          {tab === "items" && <DataTable rows={s.items || []} cols={[{ key: "item_id", label: "Item" }, { key: "approved_for_item", label: "Approved", render: (r) => String(r.approved_for_item) }, { key: "lead_time_days", label: "Lead time" }, { key: "moq", label: "MOQ" }, { key: "lot_size", label: "Lot" }]} />}
          {tab === "history" && <DataTable rows={s.recent_purchases || []} cols={Object.keys((s.recent_purchases || [])[0] || { id: 1 }).filter((k) => !["created_at", "created_by", "updated_at", "updated_by", "row_version"].includes(k)).map((k) => ({ key: k, label: k.replace(/_/g, " ") }))} />}
          {tab === "pos" && <DataTable rows={s.purchase_orders || []} cols={[{ key: "id", label: "PO", render: (r: any) => <Link to={`/procurement/purchase-orders/${r.id}`}>{r.id}</Link> }, { key: "status", label: "Status", render: (r: any) => <Badge>{r.status}</Badge> }, { key: "grand_total", label: "Total", render: (r: any) => inr(r.grand_total) }, { key: "eta", label: "ETA", render: (r: any) => d(r.eta) }]} />}
          {tab === "mail" && <DataTable rows={s.messages || []} cols={[{ key: "at", label: "When", render: (r: any) => dt(r.at) }, { key: "direction", label: "Dir" }, { key: "subject", label: "Subject", render: (r: any) => <Link to={`/mail/${r.id}`}>{r.subject}</Link> }]} />}
          {tab === "incidents" && <DataTable rows={s.quality_incidents || []} cols={Object.keys((s.quality_incidents || [])[0] || { id: 1 }).filter((k) => !["created_by", "updated_at", "updated_by", "row_version"].includes(k)).map((k) => ({ key: k, label: k.replace(/_/g, " ") }))} />}
        </Page>
      )}
    </Guard>
  );
}

export function ProcReports() {
  const [tab, setTab] = useState("pending");
  const q = useApi(`/api/v1/procurement/reports/${tab}`, [tab]);
  return (
    <Page title="Procurement reports" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Tabs value={tab} onChange={setTab} tabs={[["pending", "Pending actions"], ["supplier_performance", "Supplier performance"], ["price_variation", "Price variation"], ["expected_deliveries", "Expected deliveries"]]} />
      <Guard q={q}>
        {(r: any) => {
          const tables: [string, any[]][] = tab === "pending" ? Object.entries(r).filter(([, v]) => Array.isArray(v)) as [string, any[]][] : [["", r.items || []]];
          return (
            <>
              {tables.map(([name, rows]) => (
                <div key={name} className="mb-3">
                  {name && <h2 className="mb-1">{name.replace(/_/g, " ")}</h2>}
                  <DataTable rows={rows.map((x, i) => ({ _k: i, ...x }))} rowKey="_k" cols={Object.keys(rows[0] || { none: 1 }).map((k) => ({ key: k, label: k.replace(/_/g, " "), render: (x: any) => (/total|price|cost/.test(k) && x[k] != null && !isNaN(Number(x[k])) ? inr(x[k]) : typeof x[k] === "object" && x[k] !== null ? JSON.stringify(x[k]) : String(x[k] ?? "—")) }))} />
                </div>
              ))}
            </>
          );
        }}
      </Guard>
    </Page>
  );
}
