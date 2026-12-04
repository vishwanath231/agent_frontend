import { useState } from "react";
import { useParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { MetricCard } from "@/components/shared/metric-card";
import { Pill, StatusBadge } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SimpleTable } from "@/components/shared/simple-table";
import { useAuth } from "@/features/auth";
import { useUrlTab } from "@/hooks/use-url-tab";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatInr } from "@/utils/currency";
import { formatDate } from "@/utils/date";
import { useCustomer } from "../../api/sales-queries";
import { CreditOverrideDialog } from "../components/credit-override-dialog";

const CUSTOMER_TABS = ["overview", "enquiries", "quotations", "orders", "activity", "contacts"] as const;

/** UI-SA-04 Customer details: profile, credit, enquiries, quotations, orders, communication and contacts (UI-SA-09 activity). */
export function CustomerDetailPage() {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const q = useCustomer(id);
  const [override, setOverride] = useState(false);
  const [tab, setTab] = useUrlTab(CUSTOMER_TABS);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  const c = q.data;
  const won = c.orders.filter((o) => o.stage === "won");
  const lastOrder = won.map((o) => o.updated_at).sort().at(-1);
  return (
    <Page>
      <PageHeader
        title={c.name}
        screenId="UI-SA-04"
        meta={
          <>
            <span className="tabular">{c.id}</span>
            {c.gstin && <span className="font-mono text-[0.75rem]">GSTIN {c.gstin}</span>}
            {c.credit_hold ? <Pill tone="danger">Credit hold{c.credit_override_until ? ` · override until ${formatDate(c.credit_override_until)}` : ""}</Pill> : <Pill tone="success">No credit hold</Pill>}
            <SimulatedBadge mode={c.data_mode} />
          </>
        }
        actions={can("finance.override") && c.credit_hold ? <Button onClick={() => setOverride(true)}><ShieldCheck aria-hidden /> Override credit hold</Button> : undefined}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Enquiries" value={c.enquiries.length} />
        <MetricCard label="Quotations" value={c.quotations.length} />
        <MetricCard label="Orders won" value={won.length} context={lastOrder ? `Last ${formatDate(lastOrder)}` : "No orders yet"} />
        {"outstanding_ar" in c && c.outstanding_ar != null ? (
          <MetricCard label="Outstanding AR (internal)" value={formatInr(c.outstanding_ar, 0)} context="Never shared externally" />
        ) : (
          <MetricCard label="Payment terms" value={<span className="text-[1.125rem]">{c.payment_terms}</span>} />
        )}
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries ({c.enquiries.length})</TabsTrigger>
          <TabsTrigger value="quotations">Quotations ({c.quotations.length})</TabsTrigger>
          <TabsTrigger value="orders">Opportunities ({c.orders.length})</TabsTrigger>
          <TabsTrigger value="activity">Communication &amp; activity</TabsTrigger>
          <TabsTrigger value="contacts">Contacts ({c.contacts.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-3">
          <Panel title="Profile">
            <KeyValueList
              columns={3}
              items={[
                ["Name", c.name],
                ["Customer ID", c.id],
                ["GSTIN", c.gstin ?? "—"],
                ["City", c.city ?? "—"],
                ["Domain", c.domain ?? "—"],
                ["Phone", c.phone ?? "—"],
                ["Owner", c.owner_user_id ?? "Unassigned"],
                ["Segment", c.segment ?? "—"],
                ["Payment terms", c.payment_terms],
                ["External ref", c.external_ref ?? "—"],
              ]}
            />
          </Panel>
        </TabsContent>
        <TabsContent value="enquiries" className="mt-3">
          <SimpleTable empty="No enquiries yet" head={["Enquiry", "Status", "Received"]} rows={c.enquiries.map((e) => [<RecordLink key="i" id={e.id} />, <StatusBadge key="s" status={e.status} />, formatDate(e.created_at)])} />
        </TabsContent>
        <TabsContent value="quotations" className="mt-3">
          <SimpleTable empty="No quotations yet" head={["Quotation", "Version", "Status", "Grand total", "Date"]} align={[0, 0, 0, 1, 0]} rows={c.quotations.map((x) => [<RecordLink key="i" id={x.id} />, `v${x.version}`, <StatusBadge key="s" status={x.status} />, formatInr(x.grand_total), formatDate(x.created_at)])} />
        </TabsContent>
        <TabsContent value="orders" className="mt-3">
          <SimpleTable empty="No opportunities yet" head={["Opportunity", "Enquiry", "Stage", "Value", "Customer PO", "Sales order", "Lost reason"]} align={[0, 0, 0, 1, 0, 0, 0]} rows={c.orders.map((o) => [o.id, <RecordLink key="e" id={o.enquiry_id} />, <StatusBadge key="s" status={o.stage} />, formatInr(o.value), o.customer_po_ref ?? "—", o.sales_order_ref ?? "—", o.lost_reason ?? "—"])} />
        </TabsContent>
        <TabsContent value="activity" className="mt-3">
          <Panel title="Activity" description="Recorded changes and decisions for this customer"><EntityHistory entityIds={[c.id]} filterable /></Panel>
        </TabsContent>
        <TabsContent value="contacts" className="mt-3">
          <SimpleTable empty="No contacts recorded" head={["Name", "Email", "Phone", "Primary"]} rows={c.contacts.map((p) => [p.name, p.email, p.phone ?? "—", p.is_primary ? <Pill key="p" tone="brand">Primary</Pill> : ""])} />
        </TabsContent>
      </Tabs>
      <CreditOverrideDialog customerId={c.id} open={override} onOpenChange={setOverride} />
    </Page>
  );
}
