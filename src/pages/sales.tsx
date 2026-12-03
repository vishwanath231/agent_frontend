// AG-02 Sales & CRM screens. Every write goes through the API; the agent's drafts are shown with their sources and gaps.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, newKey } from "../api";
import { useAuth } from "../auth";
import {
  Badge, Button, DataTable, Empty, Field, Guard, Json, KV, Modal, Notice, Page, SearchSelect, Section, Sim, Tabs, d, dt, inr, num,
  useAction, useApi,
} from "../ui";

const STATUS_FILTERS = ["", "received", "needs_info", "pack_building", "quote_draft", "won", "lost", "closed_not_enquiry"];

export function Enquiries() {
  const [status, setStatus] = useState("");
  const q = useApi(`/api/v1/sales/enquiries${status ? `?status=${status}` : ""}`, [status]);
  return (
    <Page
      title="Enquiries"
      sub="Customer enquiries filed by AG-02 from the sales mailbox."
      actions={
        <>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {s || "All statuses"}
              </option>
            ))}
          </select>
          <Button onClick={q.reload}>Refresh</Button>
        </>
      }
    >
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            empty="No enquiries yet. Use the mail simulator to send one to the sales mailbox."
            cols={[
              { key: "id", label: "Enquiry", render: (r) => <Link to={`/sales/enquiries/${r.id}`}>{r.id}</Link> },
              { key: "created_at", label: "Received", render: (r) => dt(r.created_at) },
              { key: "customer_name", label: "Customer", render: (r) => r.customer_name || <span className="text-amber-700">unidentified</span> },
              { key: "products", label: "Products" },
              { key: "need_by", label: "Need by", render: (r) => d(r.need_by) },
              { key: "quote_by", label: "Quote by", render: (r) => d(r.quote_by) },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "missing_fields", label: "Missing", render: (r) => (r.missing_fields?.length ? r.missing_fields.join(", ") : "—") },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

function PeerCell({ p, kind }: { p: any; kind: "availability" | "leadtime" | "pricing" }) {
  if (!p) return <span className="text-slate-400">not requested</span>;
  const x = p.data || {};
  const key =
    kind === "availability" ? (x.available != null ? `avail ${num(x.available)} · short ${num(x.shortage_qty)}` : null)
    : kind === "leadtime" ? (x.earliest_finish ? `finish ${d(x.earliest_finish)}` : null)
    : x.suggested_price ? `${inr(x.suggested_price)} · margin ${x.margin_pct ?? "—"}%` : null;
  return (
    <div className="min-w-32" title={p.summary}>
      <div className="flex gap-1"><Badge>{p.status}</Badge><Sim mode={p.data_mode} /></div>
      <div className="text-xs text-slate-600 mt-0.5 whitespace-nowrap">{key || p.summary}</div>
    </div>
  );
}

export function EnquiryDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/sales/enquiries/${id}`);
  const items = useApi("/api/v1/items");
  const custs = useApi("/api/v1/sales/customers");
  const act = useAction();
  const [edit, setEdit] = useState<Record<number, { item_id?: string; qty?: string; uom?: string }>>({});
  const [cust, setCust] = useState<string | null>(null);
  const [needBy, setNeedBy] = useState("");

  const itemOpts = useMemo(
    () => (items.data?.items || []).filter((i: any) => i.item_type === "FG").map((i: any) => ({ value: i.id, label: i.description, hint: i.uom })),
    [items.data],
  );
  const custOpts = useMemo(
    () => (custs.data?.items || []).map((c: any) => ({ value: c.id, label: c.name, hint: c.city })),
    [custs.data],
  );

  return (
    <Guard q={q}>
      {(e: any) => {
        const save = () =>
          act.run(async () => {
            const lines = Object.entries(edit).map(([ln, v]) => ({ line_no: Number(ln), ...v }));
            await api.patch(
              `/api/v1/sales/enquiries/${e.id}`,
              { lines, customer_id: cust || undefined, need_by: needBy || undefined },
              { ifMatch: e.row_version },
            );
            setEdit({});
            q.reload();
          }, "Saved. The agent continues from where it was waiting.");
        return (
          <Page
            title={`Enquiry ${e.id}`}
            sub={<>Status <Badge>{e.status}</Badge> · received {dt(e.created_at)} · confidence {e.confidence ?? "—"}</>}
            actions={
              <>
                {e.quotation && <Link to={`/sales/quotations/${e.quotation.id}`}>Open quotation {e.quotation.id}</Link>}
                {can("sales.write") && (
                  <>
                    <Button onClick={() => act.run(async () => { await api.post(`/api/v1/sales/enquiries/${e.id}/reextract`); q.reload(); }, "Re-extraction queued.")}>
                      Re-extract
                    </Button>
                    <Button onClick={() => act.run(async () => { await api.post(`/api/v1/sales/enquiries/${e.id}/quote-pack`, {}, { idempotencyKey: newKey() }); q.reload(); }, "Quote pack requested.")}>
                      Rebuild quote pack
                    </Button>
                  </>
                )}
                <Button onClick={q.reload}>Refresh</Button>
              </>
            }
          >
            {act.view}
            {e.missing_fields?.length > 0 && (
              <Notice>
                Missing information: <b>{e.missing_fields.join(", ")}</b>. The agent will not guess these. Fill them below and save.
              </Notice>
            )}
            {e.conflicts?.length > 0 && (
              <Notice>
                Conflicts: {e.conflicts.map((c: any) => `${c.field}: ${(c.values || []).join(" vs ")} ${c.note || ""}`).join("; ")}
              </Notice>
            )}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <Section title="Customer">
                <KV
                  rows={[
                    ["Customer", e.customer ? <Link to={`/sales/customers/${e.customer.id}`}>{e.customer.name}</Link> : <span className="text-amber-700">not identified ({e.customer_text || "no name"})</span>],
                    ["Match method", e.match_method],
                    ["Contact", `${e.contact_name || ""} ${e.contact_email || ""}`],
                    ["Credit hold", e.customer ? (e.customer.credit_hold ? <Badge tone="red">on hold</Badge> : "no") : "—"],
                    ["Delivery", `${e.incoterms || ""} ${e.delivery_place || ""}`],
                    ["Need by", d(e.need_by)],
                    ["Quote by", d(e.quote_by)],
                  ]}
                />
                {can("sales.write") && (
                  <div className="flex gap-2 items-end mt-3 flex-wrap">
                    <Field label="Set customer">
                      <SearchSelect options={custOpts} value={cust} onChange={setCust} />
                    </Field>
                    <Field label="Need by">
                      <input type="date" value={needBy} onChange={(ev) => setNeedBy(ev.target.value)} />
                    </Field>
                  </div>
                )}
              </Section>
              <Section title="Source email (untrusted content)">
                {e.source_message ? (
                  <>
                    <div className="text-xs text-slate-500 mb-1">
                      From {e.source_message.from_addr} · {e.source_message.subject} ·{" "}
                      <Link to={`/mail/${e.source_message.id}`}>open thread</Link>
                    </div>
                    <pre className="whitespace-pre-wrap text-xs bg-slate-50 border rounded p-2 max-h-64 overflow-auto">{e.source_message.body_text}</pre>
                  </>
                ) : (
                  <Empty />
                )}
              </Section>
            </div>
            <Section
              title="Lines and quote pack"
              actions={can("sales.write") && Object.keys(edit).length + (cust ? 1 : 0) + (needBy ? 1 : 0) > 0 ? <Button kind="primary" onClick={save}>Save changes</Button> : null}
            >
              <DataTable
                rows={e.lines}
                filter={false}
                cols={[
                  { key: "line_no", label: "#" },
                  { key: "product_text", label: "As written by customer" },
                  {
                    key: "item_id",
                    label: "Item",
                    render: (l) =>
                      can("sales.write") ? (
                        <SearchSelect options={itemOpts} value={edit[l.line_no]?.item_id ?? l.item_id} onChange={(v) => setEdit({ ...edit, [l.line_no]: { ...edit[l.line_no], item_id: v } })} />
                      ) : (
                        l.item_id || "—"
                      ),
                  },
                  {
                    key: "qty",
                    label: "Qty",
                    render: (l) =>
                      can("sales.write") ? (
                        <input className="w-24" value={edit[l.line_no]?.qty ?? l.qty ?? ""} placeholder="required" onChange={(ev) => setEdit({ ...edit, [l.line_no]: { ...edit[l.line_no], qty: ev.target.value } })} />
                      ) : (
                        num(l.qty)
                      ),
                  },
                  { key: "uom", label: "UOM" },
                  { key: "target_price", label: "Customer target", render: (l) => (l.target_price ? <span title="informational only (SA-BR-07)">{inr(l.target_price)}</span> : "—") },
                  { key: "availability", label: "Availability (AG-03)", render: (l) => <PeerCell kind="availability" p={l.availability} /> },
                  { key: "leadtime", label: "Lead time (AG-05)", render: (l) => <PeerCell kind="leadtime" p={l.leadtime} /> },
                  { key: "pricing", label: "Price (AG-08)", render: (l) => <PeerCell kind="pricing" p={l.pricing} /> },
                ]}
              />
            </Section>
            {e.workflow && (
              <Section title="Workflow">
                <KV
                  rows={[
                    ["Workflow", <Link to={`/workflows/${e.workflow.id}`}>{e.workflow.id} ({e.workflow.definition})</Link>],
                    ["Status", <Badge>{e.workflow.status}</Badge>],
                    ["Current step", e.workflow.current_step],
                    ["Waiting for", e.workflow.wait_kind ? `${e.workflow.wait_kind}: ${e.workflow.wait_key}` : "—"],
                    ["Trace", <Link to={`/traces/${e.workflow.trace_id}`}>{e.workflow.trace_id}</Link>],
                  ]}
                />
              </Section>
            )}
          </Page>
        );
      }}
    </Guard>
  );
}

export function Quotations() {
  const [status, setStatus] = useState("");
  const q = useApi(`/api/v1/sales/quotations${status ? `?status=${status}` : ""}`, [status]);
  return (
    <Page
      title="Quotations"
      actions={
        <>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
            {["", "draft", "blocked", "pending_approval", "approved", "sent", "won", "lost", "expired"].map((s) => (
              <option key={s} value={s}>
                {s || "All statuses"}
              </option>
            ))}
          </select>
          <Button onClick={q.reload}>Refresh</Button>
        </>
      }
    >
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "Quotation", render: (r) => <Link to={`/sales/quotations/${r.id}`}>{r.id}</Link> },
              { key: "version", label: "Ver" },
              { key: "customer_name", label: "Customer" },
              { key: "enquiry_id", label: "Enquiry", render: (r) => <Link to={`/sales/enquiries/${r.enquiry_id}`}>{r.enquiry_id}</Link> },
              { key: "grand_total", label: "Total incl. GST", className: "text-right", render: (r) => inr(r.grand_total) },
              { key: "valid_until", label: "Valid until", render: (r) => d(r.valid_until) },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "gaps", label: "Gaps", render: (r) => (r.gaps?.length ? <Badge tone="amber">{r.gaps.length}</Badge> : "—") },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function QuotationDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/sales/quotations/${id}`);
  const act = useAction();
  const [edits, setEdits] = useState<Record<number, { unit_price?: string; qty?: string; promised_date?: string }>>({});
  const [hdr, setHdr] = useState<{ payment_terms?: string; notes?: string; validity_days?: number }>({});
  return (
    <Guard q={q}>
      {(x: any) => {
        const editable = can("sales.write") && !["sent", "won", "lost", "expired"].includes(x.status);
        const dirty = Object.keys(edits).length > 0 || Object.keys(hdr).length > 0;
        return (
          <Page
            title={`Quotation ${x.id} v${x.version}`}
            sub={<>{x.customer_name} · <Badge>{x.status}</Badge> · hash {x.content_hash?.slice(0, 12)}…</>}
            actions={
              <>
                <a className="border rounded px-2.5 py-1 bg-white" href={`/api/v1/sales/quotations/${x.id}/pdf`} target="_blank" rel="noreferrer">
                  Customer PDF
                </a>
                {x.approval_id && <Link className="border rounded px-2.5 py-1 bg-white" to={`/approvals/${x.approval_id}`}>Approval {x.approval_id}</Link>}
                {editable && (
                  <Button onClick={() => act.run(async () => { await api.post(`/api/v1/sales/quotations/${x.id}/submit`); q.reload(); }, "Submitted for checks and approval.")}>
                    Submit for approval
                  </Button>
                )}
                {can("sales.write") && x.status === "approved" && (
                  <Button kind="primary" onClick={() => act.run(async () => { const r = await api.post(`/api/v1/sales/quotations/${x.id}/retry-send`); q.reload(); if (!r.resumed) throw new Error("No send is waiting for a retry."); }, "Send retried.")}>
                    Retry send
                  </Button>
                )}
                <Button onClick={q.reload}>Refresh</Button>
              </>
            }
          >
            {act.view}
            {x.gaps?.length > 0 && <Notice>Gaps (shown to the approver): {x.gaps.join("; ")}</Notice>}
            {x.policy_flags?.length > 0 && <Notice>Policy flags: {x.policy_flags.map((f: any) => (typeof f === "string" ? f : f.code || JSON.stringify(f))).join("; ")}</Notice>}
            <Section title="Lines" actions={editable && dirty ? (
              <Button kind="primary" onClick={() => act.run(async () => {
                const lines = Object.entries(edits).map(([ln, v]) => ({ line_no: Number(ln), ...v }));
                await api.patch(`/api/v1/sales/quotations/${x.id}`, { ...hdr, lines }, { ifMatch: x.row_version });
                setEdits({}); setHdr({}); q.reload();
              }, "Revised. Any pending approval is superseded and a new one is requested.")}>Save revision</Button>
            ) : null}>
              <DataTable
                rows={x.lines}
                filter={false}
                cols={[
                  { key: "line_no", label: "#" },
                  { key: "description", label: "Description" },
                  { key: "qty", label: "Qty", render: (l) => (editable ? <input className="w-20" value={edits[l.line_no]?.qty ?? l.qty} onChange={(e) => setEdits({ ...edits, [l.line_no]: { ...edits[l.line_no], qty: e.target.value } })} /> : `${num(l.qty)} ${l.uom}`) },
                  { key: "unit_price", label: "Unit price", render: (l) => (editable ? <input className="w-28" value={edits[l.line_no]?.unit_price ?? l.unit_price ?? ""} onChange={(e) => setEdits({ ...edits, [l.line_no]: { ...edits[l.line_no], unit_price: e.target.value } })} /> : inr(l.unit_price)) },
                  { key: "amount", label: "Amount", className: "text-right", render: (l) => inr(l.amount) },
                  { key: "gst_pct", label: "GST %" },
                  { key: "promised_date", label: "Promised", render: (l) => (editable ? <input type="date" value={edits[l.line_no]?.promised_date ?? l.promised_date ?? ""} onChange={(e) => setEdits({ ...edits, [l.line_no]: { ...edits[l.line_no], promised_date: e.target.value } })} /> : d(l.promised_date)) },
                  { key: "earliest_finish", label: "Earliest finish", render: (l) => d(l.earliest_finish) },
                  { key: "gap", label: "Gap" },
                ]}
              />
              <div className="flex justify-end mt-2">
                <KV rows={[["Subtotal", inr(x.subtotal)], ["GST", inr(x.tax_total)], ["Grand total", <b>{inr(x.grand_total)}</b>]]} />
              </div>
            </Section>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <Section title="Terms">
                {editable ? (
                  <>
                    <Field label="Payment terms"><input value={hdr.payment_terms ?? x.payment_terms ?? ""} onChange={(e) => setHdr({ ...hdr, payment_terms: e.target.value })} /></Field>
                    <Field label="Validity (days)"><input type="number" className="w-24" value={hdr.validity_days ?? x.validity_days} onChange={(e) => setHdr({ ...hdr, validity_days: Number(e.target.value) })} /></Field>
                    <Field label="Notes"><textarea rows={3} value={hdr.notes ?? x.notes ?? ""} onChange={(e) => setHdr({ ...hdr, notes: e.target.value })} /></Field>
                  </>
                ) : (
                  <KV rows={[["Payment", x.payment_terms], ["Delivery", x.delivery_terms], ["Valid until", d(x.valid_until)], ["Notes", x.notes], ["Exclusions", x.exclusions]]} />
                )}
                <KV rows={[["Sent", x.sent_at ? dt(x.sent_at) : "not sent"], ["Workflow", x.workflow_id ? <Link to={`/workflows/${x.workflow_id}`}>{x.workflow_id}</Link> : "—"]]} />
              </Section>
              {x.internal && (
                <Section title="Internal: cost and margin (not shown to customer)">
                  {Object.entries(x.internal.lines || {}).map(([ln, v]: any) => (
                    <KV key={ln} rows={[[`Line ${ln} unit cost`, inr(v.unit_cost)], ["Suggested price", inr(v.suggested_price)], ["Margin", `${v.margin_pct ?? "—"} %`], ["Cost sheet", v.cost_sheet_id]]} />
                  ))}
                  {x.internal.material_risk?.length > 0 && <Json value={x.internal.material_risk} />}
                </Section>
              )}
            </div>
            {x.revision_history?.length > 0 && (
              <Section title="Revision history">
                <Json value={x.revision_history} />
              </Section>
            )}
          </Page>
        );
      }}
    </Guard>
  );
}

const STAGES = ["new", "qualified", "quoted", "negotiation", "won", "lost"];
const LOST = ["price", "delivery", "specification", "competitor", "project_cancelled", "no_response", "other"];

export function Opportunities() {
  const { can } = useAuth();
  const q = useApi("/api/v1/sales/opportunities");
  const [sel, setSel] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const act = useAction();
  return (
    <Page title="Pipeline" sub="Opportunities; marking won needs the customer PO reference, lost needs a reason (SA-BR-10)." actions={<Button onClick={q.reload}>Refresh</Button>}>
      {act.view}
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "Opportunity" },
              { key: "customer_name", label: "Customer" },
              { key: "enquiry_id", label: "Enquiry", render: (r) => <Link to={`/sales/enquiries/${r.enquiry_id}`}>{r.enquiry_id}</Link> },
              { key: "value", label: "Value (ex-GST)", render: (r) => inr(r.value) },
              { key: "stage", label: "Stage", render: (r) => <Badge>{r.stage}</Badge> },
              { key: "customer_po_ref", label: "Customer PO" },
              { key: "sales_order_ref", label: "Sales order" },
              { key: "lost_reason", label: "Lost reason" },
              { key: "a", label: "", render: (r) => (can("sales.write") && !["won", "lost"].includes(r.stage) ? <Button onClick={() => { setSel(r); setForm({ stage: r.stage }); }}>Change stage</Button> : null) },
            ]}
          />
        )}
      </Guard>
      {sel && (
        <Modal title={`Change stage: ${sel.id}`} onClose={() => setSel(null)}>
          <Field label="Stage">
            <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
              {STAGES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {form.stage === "won" && <Field label="Customer PO reference (required)"><input value={form.customer_po_ref || ""} onChange={(e) => setForm({ ...form, customer_po_ref: e.target.value })} /></Field>}
          {form.stage === "lost" && (
            <>
              <Field label="Lost reason (required)">
                <select value={form.lost_reason || ""} onChange={(e) => setForm({ ...form, lost_reason: e.target.value })}>
                  <option value="">Select…</option>
                  {LOST.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Competitor"><input value={form.competitor || ""} onChange={(e) => setForm({ ...form, competitor: e.target.value })} /></Field>
              <Field label="Detail"><textarea value={form.lost_detail || ""} onChange={(e) => setForm({ ...form, lost_detail: e.target.value })} /></Field>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setSel(null)}>Cancel</Button>
            <Button kind="primary" onClick={async () => { if (await act.run(() => api.post(`/api/v1/sales/opportunities/${sel.id}/stage`, form, { ifMatch: sel.row_version }), "Stage updated.")) { setSel(null); q.reload(); } }}>
              Save
            </Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

export function Followups() {
  const { can } = useAuth();
  const q = useApi("/api/v1/sales/followups");
  const [sel, setSel] = useState<any>(null);
  const [msg, setMsg] = useState({ subject: "", body: "" });
  const act = useAction();
  return (
    <Page title="Follow-ups" sub="Drafted by AG-02 at T+3 / T+7 business days. Your Send is the approval (OQ-16); mail goes in the original thread." actions={<Button onClick={q.reload}>Refresh</Button>}>
      {act.view}
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "Follow-up" },
              { key: "quotation_id", label: "Quotation", render: (r) => <Link to={`/sales/quotations/${r.quotation_id}`}>{r.quotation_id} v{r.quotation_version}</Link> },
              { key: "kind", label: "Kind" },
              { key: "due_date", label: "Due", render: (r) => d(r.due_date) },
              { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              { key: "draft_subject", label: "Draft subject" },
              { key: "a", label: "", render: (r) => (can("sales.write") && ["drafted", "scheduled"].includes(r.status) ? <Button onClick={() => { setSel(r); setMsg({ subject: r.draft_subject || "", body: r.draft_body || "" }); }}>Review &amp; send</Button> : null) },
            ]}
          />
        )}
      </Guard>
      {sel && (
        <Modal title={`Send follow-up ${sel.id}`} onClose={() => setSel(null)}>
          <Field label="Subject"><input value={msg.subject} onChange={(e) => setMsg({ ...msg, subject: e.target.value })} /></Field>
          <Field label="Body"><textarea rows={8} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} /></Field>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setSel(null)}>Cancel</Button>
            <Button kind="primary" disabled={!msg.subject || !msg.body} onClick={async () => { if (await act.run(() => api.post(`/api/v1/sales/followups/${sel.id}/send`, msg), "Follow-up sent.")) { setSel(null); q.reload(); } }}>
              Send
            </Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

export function Customers() {
  const q = useApi("/api/v1/sales/customers");
  return (
    <Page title="Customers">
      <Guard q={q}>
        {(data: any) => (
          <DataTable
            rows={data.items}
            cols={[
              { key: "id", label: "Customer", render: (r) => <Link to={`/sales/customers/${r.id}`}>{r.id}</Link> },
              { key: "name", label: "Name" },
              { key: "city", label: "City" },
              { key: "gstin", label: "GSTIN" },
              { key: "segment", label: "Segment" },
              { key: "credit_hold", label: "Credit", render: (r) => (r.credit_hold ? <Badge tone="red">hold</Badge> : <Badge tone="green">ok</Badge>) },
              { key: "outstanding_ar", label: "Outstanding AR", render: (r) => (r.outstanding_ar !== undefined ? inr(r.outstanding_ar) : "restricted") },
            ]}
          />
        )}
      </Guard>
    </Page>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/api/v1/sales/customers/${id}`);
  const act = useAction();
  const [ov, setOv] = useState({ until: "", reason: "" });
  return (
    <Guard q={q}>
      {(c: any) => (
        <Page title={c.name} sub={`${c.id} · ${c.city || ""}`}>
          {act.view}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            <Section title="Account">
              <KV rows={[["GSTIN", c.gstin], ["Domain", c.domain], ["Phone", c.phone], ["Payment terms", c.payment_terms], ["Owner", c.owner_user_id],
                ["Credit hold", c.credit_hold ? <Badge tone="red">hold</Badge> : "no"], ["Override until", d(c.credit_override_until)],
                ["Outstanding AR", c.outstanding_ar !== undefined ? inr(c.outstanding_ar) : "restricted"]]} />
              {can("finance.override") && c.credit_hold && (
                <div className="mt-3 flex gap-2 items-end flex-wrap">
                  <Field label="Override until"><input type="date" value={ov.until} onChange={(e) => setOv({ ...ov, until: e.target.value })} /></Field>
                  <Field label="Reason"><input value={ov.reason} onChange={(e) => setOv({ ...ov, reason: e.target.value })} /></Field>
                  <Button kind="primary" disabled={!ov.until || !ov.reason} onClick={() => act.run(async () => { await api.post(`/api/v1/sales/customers/${c.id}/credit-override`, ov); q.reload(); }, "Override recorded.")}>Override credit hold</Button>
                </div>
              )}
            </Section>
            <Section title="Contacts">
              <DataTable rows={c.contacts || []} filter={false} cols={[{ key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }]} />
            </Section>
          </div>
          <Section title="Quotations">
            <DataTable rows={c.quotations || []} cols={[{ key: "id", label: "Quotation", render: (r) => <Link to={`/sales/quotations/${r.id}`}>{r.id}</Link> }, { key: "version", label: "Ver" }, { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> }, { key: "grand_total", label: "Total", render: (r) => inr(r.grand_total) }, { key: "created_at", label: "Created", render: (r) => d(r.created_at) }]} />
          </Section>
        </Page>
      )}
    </Guard>
  );
}

export function SalesReports() {
  const [tab, setTab] = useState("pipeline");
  const q = useApi(`/api/v1/sales/reports/${tab}`, [tab]);
  return (
    <Page title="Sales reports" actions={<Button onClick={q.reload}>Refresh</Button>}>
      <Tabs value={tab} onChange={setTab} tabs={[["pipeline", "Pipeline"], ["pending_quotes", "Pending quotes"], ["lost_analysis", "Lost analysis"], ["repeat_customers", "Repeat customers"], ["activity", "Today's activity"]]} />
      <Guard q={q}>
        {(r: any) => {
          if (tab === "pipeline")
            return (
              <>
                <KV rows={[["Open opportunities", r.totals?.open_count], ["Conversion", `${r.totals?.conversion_pct ?? "—"} %`], ["As of", dt(r.as_of)]]} />
                <div className="mt-3">
                  <DataTable rows={Object.entries(r.by_stage || {}).map(([k, v]: any) => ({ id: k, ...v }))} filter={false} cols={[{ key: "id", label: "Stage", render: (x) => <Badge>{x.id}</Badge> }, { key: "count", label: "Count" }, { key: "value", label: "Value", render: (x) => inr(x.value) }]} />
                </div>
              </>
            );
          if (tab === "lost_analysis")
            return (
              <>
                <KV rows={[["Lost", r.count], ["By reason", JSON.stringify(r.by_reason)], ["Competitors", JSON.stringify(r.competitors)]]} />
                <div className="mt-3"><DataTable rows={r.items || []} cols={Object.keys(r.items?.[0] || { id: 1 }).map((k) => ({ key: k, label: k }))} /></div>
              </>
            );
          if (tab === "activity")
            return <KV rows={[["Date", d(r.date)], ["Enquiries received", r.enquiries_received], ["Quotations sent", r.quotations_sent], ["Enquiries", (r.enquiry_ids || []).join(", ")], ["Quotations", (r.quotation_ids || []).join(", ")]]} />;
          const rows = r.items || [];
          return <DataTable rows={rows} rowKey={rows[0]?.id ? "id" : "customer_id"} cols={Object.keys(rows[0] || { none: 1 }).map((k) => ({ key: k, label: k.replace(/_/g, " "), render: (x: any) => (/total|value/.test(k) ? inr(x[k]) : typeof x[k] === "object" ? JSON.stringify(x[k]) : String(x[k] ?? "—")) }))} />;
        }}
      </Guard>
    </Page>
  );
}
