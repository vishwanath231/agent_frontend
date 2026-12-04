import { Link, useParams } from "react-router-dom";
import type { DelayRecord } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { InlineWarning } from "@/components/shared/data-gaps";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { ValueView } from "@/components/shared/value-view";
import { SimpleTable } from "@/components/shared/simple-table";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { WorkflowSteps } from "@/features/platform/agent-monitor/components/workflow-steps";
import { useWorkflow } from "@/features/platform/agent-monitor/api/agent-queries";
import { formatDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { useDelay } from "../../api/procurement-queries";

type Material = { item_id?: string; qty?: string; uom?: string };
type Order = { enquiry_id?: string; sales_order?: string | null; customer_id?: string; sales_owner?: string | null; customer_need_by?: string };

/** UI-PR-12 delay pack (WF-04): slip, affected materials and customer orders, business impact, supplier follow-up draft. */
export function DelayDetailPage() {
  const { id = "" } = useParams();
  const q = useDelay(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <DelayView d={q.data} />;
}

function DelayView({ d }: { d: DelayRecord }) {
  const wf = useWorkflow(d.workflow_id);
  const a = d.affected ?? {};
  const materials = (a.materials as Material[] | undefined) ?? [];
  const orders = (a.orders as Order[] | undefined) ?? [];
  const packReady = Object.keys(a).length > 0;
  return (
    <Page>
      <PageHeader title={`Supplier delay ${d.id}`} screenId="UI-PR-12" meta={<><StatusBadge status={d.severity} /><StatusBadge status={d.status} /><span>PO <RecordLink id={d.po_id} /></span>{d.workflow_id && <span>Workflow <RecordLink id={d.workflow_id} /></span>}</>} />
      {!packReady && <InlineWarning tone="info" className="mb-4">The procurement assistant is still preparing the delay pack (affected orders, impact and follow-up draft).</InlineWarning>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Slip">
            <KeyValueList columns={3} items={[["Committed date", formatDate(d.committed_date)], ["New ETA", <span className="font-medium text-danger">{formatDate(d.new_eta)}</span>], ["Slip", `${d.slip_days} day${d.slip_days === 1 ? "" : "s"}`]]} />
            {a.business_impact && <div className="mt-4"><div className="text-label text-muted-foreground">Business impact</div><p className="mt-1 text-[0.8125rem]">{String(a.business_impact)}</p></div>}
          </Panel>
          <Panel flush title={`Customer orders affected (${orders.length})`}>
            <SimpleTable
              head={["Enquiry", "Sales order", "Customer", "Customer need-by", "Sales owner"]}
              rows={orders.map((o) => [<RecordLink id={o.enquiry_id} />, o.sales_order ?? "—", o.customer_id ? <RecordLink id={o.customer_id} /> : "—", formatDate(o.customer_need_by), o.sales_owner ?? "Sales head"])}
              empty="No customer order is linked to this purchase."
            />
          </Panel>
          <Panel flush title="Materials">
            <SimpleTable head={["Item", "Quantity"]} rows={materials.map((m) => [m.item_id ?? "—", formatQty(m.qty, m.uom)])} empty="Not reported yet." />
          </Panel>
          {a.alternatives != null && <Panel title="Alternatives to consider"><ValueView value={a.alternatives} /></Panel>}
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Supplier follow-up draft" description="Prepared from the SKL-PR-08 template.">
            {d.followup_draft ? <UntrustedText text={d.followup_draft} label="Draft · shown as text" /> : <p className="text-[0.8125rem] text-muted-foreground">No draft yet.</p>}
            <p className="mt-2 text-support text-muted-foreground">
              The follow-up to the supplier is edited, approved (AP-SUP-FUP-SEND) and sent from the order's{" "}
              <Link className="text-primary underline underline-offset-2" to={`/procurement/purchase-orders/${d.po_id}?tab=followups`}>Follow-ups tab</Link>. Sales owners were notified automatically.
            </p>
          </Panel>
          <Panel title="Workflow"><WorkflowSteps workflow={wf.data} /></Panel>
          <Panel title="Activity"><EntityHistory entityIds={[d.id, d.po_id]} filterable /></Panel>
        </div>
      </div>
    </Page>
  );
}
