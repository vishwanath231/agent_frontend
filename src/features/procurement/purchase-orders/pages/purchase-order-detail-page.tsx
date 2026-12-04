import { useState } from "react";
import { PdfPreview } from "@/components/shared/pdf-preview";
import { useParams } from "react-router-dom";
import { CalendarCheck, FileDown, PackageCheck, RotateCw } from "lucide-react";
import type { PurchaseOrder } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { HashDisplay } from "@/components/shared/hash-display";
import { InlineWarning } from "@/components/shared/data-gaps";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { SubmitButton } from "@/components/feedback/submit-button";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { ThreadView } from "@/features/platform/mail/components/thread-view";
import { EmptyState } from "@/components/feedback/states";
import { useUrlState } from "@/hooks/use-url-state";
import { useUrlTab } from "@/hooks/use-url-tab";
import { SupplierFollowupsPanel } from "../../communications/components/supplier-followups";
import { formatDate, formatDateTime } from "@/utils/date";
import { useRetryPoSend, usePurchaseOrder } from "../../api/procurement-queries";
import { PoLinesTable } from "../components/po-lines";
import { CONFIRMABLE, ConfirmationDialog, GrnDialog } from "../components/po-actions";

const TABS = ["order", "emails", "followups"] as const;
const KEYS = ["fup"] as const;

/**
 * UI-PR-10 PO detail. Stage 3: the supplier thread (UI-PR-13) and delay follow-ups are tabs of the order. The PO is read-only here: the API has no edit endpoint, so changes go through a new
 * selection/approval. Actions are limited to what the API offers: retry send, record confirmation, simulated GRN.
 */
export function PurchaseOrderDetailPage() {
  const { id = "" } = useParams();
  const q = usePurchaseOrder(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <PoView po={q.data} />;
}

function PoView({ po }: { po: PurchaseOrder }) {
  const { can } = useAuth();
  const retry = useRetryPoSend(po.id);
  const [dlg, setDlg] = useState<"confirm" | "grn" | null>(null);
  const [tab, setTab] = useUrlTab(TABS);
  const [u, setU] = useUrlState(KEYS);
  const late = !!po.eta && !!po.committed_date && po.eta > po.committed_date;
  return (
    <Page>
      <PageHeader
        title={<>{po.id} <span className="text-muted-foreground">v{po.version}</span></>}
        screenId="UI-PR-10"
        meta={<><StatusBadge status={po.status} /><span>{po.supplier_name ?? po.supplier_id}</span>{po.approval_id && <span>Approval <RecordLink id={po.approval_id} /></span>}<HashDisplay hash={po.content_hash} />{po.erp_ref && <Pill tone="simulated">ERP {po.erp_ref}</Pill>}</>}
        actions={
          <>
            {po.pdf_artifact_id && <Button variant="outline" asChild><a href={`/api/v1/procurement/purchase-orders/${po.id}/pdf`} target="_blank" rel="noopener noreferrer"><FileDown aria-hidden /> PDF</a></Button>}
            {can("procurement.write") && po.status === "approved" && !po.sent_at && <SubmitButton variant="outline" pending={retry.isPending} onClick={() => retry.mutate()}><RotateCw aria-hidden /> Retry send</SubmitButton>}
            {can("procurement.grn") && CONFIRMABLE.has(po.status) && <Button variant="outline" onClick={() => setDlg("grn")}><PackageCheck aria-hidden /> Goods receipt</Button>}
            {can("procurement.write") && CONFIRMABLE.has(po.status) && <Button onClick={() => setDlg("confirm")}><CalendarCheck aria-hidden /> Record confirmation</Button>}
          </>
        }
      />
      {po.status === "pending_approval" && <InlineWarning tone="info" className="mb-4">Waiting for AP-PO-ISSUE. Nothing is sent to the supplier until it is approved.</InlineWarning>}
      {po.status === "approved" && !po.sent_at && <InlineWarning className="mb-4">Approved but not sent yet. If sending failed, retry it; the send is idempotent.</InlineWarning>}
      {late && <InlineWarning tone="danger" className="mb-4">The ETA {formatDate(po.eta)} is after the committed date {formatDate(po.committed_date)}.</InlineWarning>}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-2">
          <TabsTrigger value="order">Order</TabsTrigger>
          <TabsTrigger value="emails">Emails</TabsTrigger>
          <TabsTrigger value="followups">Follow-ups</TabsTrigger>
        </TabsList>
        <TabsContent value="emails">
          {po.thread_id ? <ThreadView id={po.thread_id} /> : <Panel><EmptyState title="No emails yet" description="The supplier thread starts when the approved PO is sent." /></Panel>}
        </TabsContent>
        <TabsContent value="followups">
          <SupplierFollowupsPanel scope={{ po_id: po.id }} selectedId={u.fup || null} onSelect={(id) => setU({ fup: id })} emptyDescription="A delay follow-up is drafted when this order's ETA slips past the committed date (WF-04)." />
        </TabsContent>
        <TabsContent value="order">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Order">
            <KeyValueList columns={3} items={[
              ["Supplier", <span>{po.supplier_name ?? po.supplier_id} <span className="text-muted-foreground">({po.supplier_id})</span></span>],
              ["PR", <RecordLink id={po.pr_id} />],
              ["Comparison", <RecordLink id={po.comparison_id} />],
              ["Supplier quotation", <RecordLink id={po.supplier_quotation_id} />],
              ["Payment terms", po.payment_terms ?? "—"],
              ["Delivery place", po.delivery_place ?? "—"],
              ["Need by", formatDate(po.need_by)],
              ["Committed", formatDate(po.committed_date)],
              ["ETA", <span className={late ? "font-medium text-danger" : undefined}>{formatDate(po.eta)}</span>],
              ["Sent", po.sent_at ? formatDateTime(po.sent_at) : "Not sent"],
              ["Mail thread", <RecordLink id={po.thread_id} />],
              ["Workflow", <RecordLink id={po.workflow_id} />],
            ]} />
          </Panel>
          <Panel flush title="Lines"><PoLinesTable po={po} /></Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Tabs defaultValue="tracking">
            <TabsList><TabsTrigger value="tracking">Confirmations and delays</TabsTrigger><TabsTrigger value="pdf">PDF</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
            <TabsContent value="tracking" className="grid gap-4">
              <Panel title={`Confirmations (${po.confirmations?.length ?? 0})`}>
                {po.confirmations?.length ? (
                  <ul className="grid gap-3 text-[0.8125rem]">
                    {po.confirmations.map((c) => (
                      <li key={c.id} className="rounded-md border border-hairline px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2"><StatusBadge status={c.kind} /><span>ETA <span className="font-medium">{formatDate(c.eta)}</span></span><span className="ml-auto text-muted-foreground">{formatDateTime(c.created_at)} · {c.recorded_by ?? "from email"}</span></div>
                        {c.source_text && <UntrustedText className="mt-2" text={c.source_text} label={c.source_message_id ? "From supplier email · shown as text" : "Note"} maxHeight="8rem" />}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-[0.8125rem] text-muted-foreground">No confirmation yet.</p>}
              </Panel>
              <Panel title={`Delays (${po.delays?.length ?? 0})`}>
                {po.delays?.length ? <ul className="grid gap-2 text-[0.8125rem]">{po.delays.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-2"><RecordLink id={d.id} /><StatusBadge status={d.severity} /><span>{d.slip_days} days late, new ETA {formatDate(d.new_eta)}</span><StatusBadge status={d.status} className="ml-auto" /></li>)}</ul> : <p className="text-[0.8125rem] text-muted-foreground">No delays recorded.</p>}
              </Panel>
            </TabsContent>
            <TabsContent value="pdf">
              <Panel flush>
                {po.pdf_artifact_id ? <PdfPreview title={`${po.id} PDF`} url={`/api/v1/procurement/purchase-orders/${po.id}/pdf`} version={po.row_version} className="rounded-lg" /> : <p className="px-4 py-8 text-center text-[0.8125rem] text-muted-foreground">No PDF rendered yet.</p>}
              </Panel>
            </TabsContent>
            <TabsContent value="history"><Panel><EntityHistory entityIds={[po.id, po.approval_id, ...(po.delays ?? []).map((d) => d.id)].slice(0, 4)} filterable /></Panel></TabsContent>
          </Tabs>
        </div>
      </div>
        </TabsContent>
      </Tabs>
      <ConfirmationDialog po={po} open={dlg === "confirm"} onOpenChange={(o) => setDlg(o ? "confirm" : null)} />
      <GrnDialog po={po} open={dlg === "grn"} onOpenChange={(o) => setDlg(o ? "grn" : null)} />
    </Page>
  );
}
