import { useParams } from "react-router-dom";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { MetricCard } from "@/components/shared/metric-card";
import { Pill, StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { SimpleTable } from "@/components/shared/simple-table";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlTab } from "@/hooks/use-url-tab";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatInr, formatUnitPrice } from "@/utils/currency";
import { formatDate, formatDateTime, formatDateTimeShort } from "@/utils/date";
import { formatNumber, formatQty } from "@/utils/quantity";
import { useSupplier } from "../../api/procurement-queries";

const SUPPLIER_TABS = ["items", "documents", "quality", "mail", "profile", "timeline"] as const;

/** UI-PR-05 Supplier 360 and scorecard: approvals, performance (with OTD basis), items, prices, documents, mail. */
export function Supplier360Page() {
  const { id = "" } = useParams();
  const q = useSupplier(id);
  const [tab, setTab] = useUrlTab(SUPPLIER_TABS);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  const s = q.data;
  const p = s.performance;
  const openPos = s.purchase_orders.filter((x) => !["closed", "received", "cancelled"].includes(x.status));
  return (
    <Page>
      <PageHeader
        title={s.name}
        screenId="UI-PR-05"
        meta={<><span className="tabular">{s.id}</span>{s.approved ? <Pill tone="success">Approved supplier</Pill> : <Pill tone="danger">Not approved</Pill>}{s.gstin && <span className="font-mono text-[0.75rem]">GSTIN {s.gstin}</span>}<SimulatedBadge mode={s.data_mode} /></>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="On-time delivery (12 m)" value={p?.otd_pct != null ? `${p.otd_pct}%` : "No history"} context={p ? `${p.on_time} of ${p.due} deliveries on time` : undefined} emphasis={p?.otd_pct != null && Number(p.otd_pct) < 85 ? "warning" : "default"} />
        <MetricCard label="Quality incidents (12 m)" value={p?.incidents_12m ?? s.quality_incidents.length} context={`${p?.open_incidents ?? 0} open`} emphasis={(p?.open_incidents ?? 0) > 0 ? "warning" : "default"} />
        <MetricCard label="Repeated delays" value={p?.delay_repeats ?? 0} />
        <MetricCard label="Open POs" value={openPos.length} context={p?.computed_at ? `Scorecard as of ${formatDateTimeShort(p.computed_at)}` : undefined} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="items">Items and prices</TabsTrigger>
          <TabsTrigger value="documents">Quotes and POs</TabsTrigger>
          <TabsTrigger value="quality">Quality incidents ({s.quality_incidents.length})</TabsTrigger>
          <TabsTrigger value="mail">Emails ({s.messages.length})</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="mt-3 grid gap-4">
          <Panel flush title="Approved items"><SimpleTable head={["Item", "Approved for item", "Lead time", "MOQ", "Lot size"]} align={[0, 0, 1, 1, 1]} empty="No items on record" rows={s.items.map((i) => [i.item_id, i.approved_for_item ? <Pill key="a" tone="success">Yes</Pill> : <Pill key="a" tone="danger">No</Pill>, i.lead_time_days != null ? `${i.lead_time_days} d` : "—", formatNumber(i.moq), formatNumber(i.lot_size)])} /></Panel>
          <Panel flush title="Recent purchases (last 10)"><SimpleTable head={["PO ref", "Date", "Item", "Qty", "Unit price", "Due", "Received"]} align={[0, 0, 0, 1, 1, 0, 0]} empty="No purchase history" rows={s.recent_purchases.map((h) => [h.po_ref, formatDate(h.po_date), h.item_id, formatNumber(h.qty), formatUnitPrice(h.unit_price), formatDate(h.due_date), h.received_date ? formatDate(h.received_date) : "Open"])} /></Panel>
        </TabsContent>
        <TabsContent value="documents" className="mt-3 grid gap-4">
          <Panel flush title="Supplier quotations"><SimpleTable head={["Quotation", "RFQ", "Status", "Qty", "Unit price", "Landed unit cost", "Total"]} align={[0, 0, 0, 1, 1, 1, 1]} empty="No quotations" rows={s.quotations.map((x) => [<RecordLink key="q" id={x.id} />, <RecordLink key="r" id={x.rfq_id} />, <StatusBadge key="s" status={x.status} />, formatQty(x.qty, x.uom), formatUnitPrice(x.unit_price), formatUnitPrice(x.landed_unit_cost), formatInr(x.total)])} /></Panel>
          <Panel flush title="Purchase orders"><SimpleTable head={["PO", "Status", "Grand total", "Committed", "ETA", "Sent"]} align={[0, 0, 1, 0, 0, 0]} empty="No purchase orders" rows={s.purchase_orders.map((x) => [<RecordLink key="p" id={x.id} />, <StatusBadge key="s" status={x.status} />, formatInr(x.grand_total), formatDate(x.committed_date), formatDate(x.eta), x.sent_at ? formatDateTimeShort(x.sent_at) : "—"])} /></Panel>
        </TabsContent>
        <TabsContent value="quality" className="mt-3">
          <Panel flush title="Quality incidents"><SimpleTable head={["Incident", "Date", "Item", "Status", "Summary"]} empty="No incidents recorded" rows={s.quality_incidents.map((x) => [x.id, formatDate(x.incident_date), x.item_id ?? "—", <StatusBadge key="s" status={x.status} />, x.summary ?? "—"])} /></Panel>
        </TabsContent>
        <TabsContent value="mail" className="mt-3">
          <Panel flush title="Messages" description="Newest first. Open a message for the full thread.">
            <SimpleTable head={["Message", "Direction", "Subject", "Time", "Thread"]} empty="No messages with this supplier" rows={s.messages.map((m) => [<RecordLink key="m" id={m.id} type="mail_message" />, m.direction === "in" ? "Received" : "Sent", m.subject, formatDateTime(m.at), <RecordLink key="t" id={m.thread_id} type="thread" />])} />
          </Panel>
        </TabsContent>
        <TabsContent value="profile" className="mt-3">
          <Panel title="Profile">
            <KeyValueList columns={3} items={[["Name", s.name], ["Supplier ID", s.id], ["GSTIN", s.gstin ?? "—"], ["City", s.city ?? "—"], ["PO contact", s.email], ["Domain", s.domain ?? "—"], ["Payment terms", s.payment_terms_days != null ? `${s.payment_terms_days} days` : "—"], ["Advance", s.advance_pct != null ? `${s.advance_pct}%` : "—"], ["External ref", s.external_ref ?? "—"]]} />
            <p className="mt-3 text-support text-muted-foreground">Contacts and terms are maintained under Master data (standalone, no ERP).</p>
          </Panel>
        </TabsContent>
        <TabsContent value="timeline" className="mt-3"><Panel title="Activity"><EntityHistory entityIds={[s.id]} filterable /></Panel></TabsContent>
      </Tabs>
    </Page>
  );
}
