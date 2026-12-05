import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FileDown, Inbox, PencilLine } from "lucide-react";
import type { SupplierQuotation } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { DataGaps, InlineWarning } from "@/components/shared/data-gaps";
import { ConfidenceIndicator, LOW_CONFIDENCE } from "@/components/shared/confidence-indicator";
import { EvidencePanel } from "@/components/shared/evidence-panel";
import { UntrustedText } from "@/components/shared/untrusted-text";
import { ToggleGroupLite } from "@/components/shared/toggle-group-lite";
import { DetailSkeleton, FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/features/auth";
import { useUrlState } from "@/hooks/use-url-state";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatInr, formatUnitPrice, formatPercent } from "@/utils/currency";
import { formatAge, formatDate } from "@/utils/date";
import { formatQty } from "@/utils/quantity";
import { cn } from "@/lib/utils";
import { useSupplierQuote, useSupplierQuotes } from "../../api/procurement-queries";
import { SqReviewForm } from "../components/sq-review-form";
import { SqGuardReview, isGuardReason } from "../components/sq-guard-review";
import { agentName } from "@/lib/agents";

const URL_KEYS = ["queue"] as const;
/** Conflicts still open: other conflicts, plus SQ-0 reasons that block and are not resolved with evidence. */
const openConflicts = (q: SupplierQuotation) => q.conflicts.filter((c) => !isGuardReason(c) || (c.blocking && !c.resolved)).length;
const NEEDS_REVIEW = new Set(["conflict", "needs_info", "parse_failed"]);
const QUEUES = [
  { value: "review", label: "Needs review" },
  { value: "accepted", label: "Accepted" },
  { value: "all", label: "All" },
];

/** UI-PR-07 Supplier quotation review: queue of parsed replies, source beside extracted values, human correction. */
export function QuoteReviewPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [u, setU] = useUrlState(URL_KEYS);
  const queue = u.queue || "review";
  const setQueue = (v: string) => setU({ queue: v });
  const list = useSupplierQuotes();
  const items = (list.data?.items ?? []).filter((q) => queue === "all" || (queue === "review" ? NEEDS_REVIEW.has(q.status) : q.status === "accepted_for_comparison"));
  const counts = { review: (list.data?.items ?? []).filter((q) => NEEDS_REVIEW.has(q.status)).length };
  useEffect(() => {
    if (!id && items.length && window.matchMedia("(min-width: 1280px)").matches) nav(`/procurement/quotations/${items[0].id}?queue=${queue}`, { replace: true });
  }, [id, items, nav, queue]);
  return (
    <Page wide>
      <PageHeader title="Supplier quotation review" screenId="UI-PR-07" description="The procurement assistant reads every supplier reply. Anything with a conflict, a missing value or a parse failure waits here for a person." meta={<span>{counts.review} waiting for review</span>} />
      <div className="grid gap-4 xl:grid-cols-[22.5rem_minmax(0,1fr)]">
        <Panel flush className="xl:sticky xl:top-[calc(var(--shell-top,3.5rem)+1.25rem)] xl:self-start" title="Queue" actions={<ToggleGroupLite label="Queue" value={queue} onChange={setQueue} options={QUEUES} />}>
          {list.isLoading ? <div className="p-3"><FeedSkeleton rows={6} /></div> : list.error ? <ErrorState compact error={list.error} onRetry={() => void list.refetch()} /> : items.length === 0 ? (
            <EmptyState icon={<Inbox aria-hidden />} title={queue === "review" ? "Nothing waiting for review" : "No quotations"} description="Replies appear here as suppliers answer RFQs." />
          ) : (
            <ul className="max-h-[calc(100vh-16.25rem)] divide-y divide-hairline overflow-y-auto scrollbar-thin" aria-label="Supplier quotations">
              {items.map((q) => (
                <li key={q.id}>
                  <Link to={`/procurement/quotations/${q.id}?queue=${queue}`} aria-current={q.id === id ? "page" : undefined}
                    className={cn("block px-4 py-3 text-[0.8125rem] hover:bg-surface-hover", q.id === id && "bg-accent font-medium shadow-[inset_2px_0_0_0_var(--primary)]")}>
                    <div className="flex items-center gap-2"><span className="font-medium">{q.id}</span><StatusBadge status={q.status} className="ml-auto" /></div>
                    <div className="mt-0.5 truncate text-muted-foreground">{q.supplier_name ?? q.supplier_id ?? "Unknown supplier"} · {q.rfq_id ?? "no RFQ"}</div>
                    <div className="mt-1 flex items-center gap-2 text-support text-subtle-foreground">
                      <span className="tabular">{q.unit_price ? formatUnitPrice(q.unit_price) : "price missing"}</span>
                      {openConflicts(q) > 0 && <Pill tone="danger">{openConflicts(q)} conflict{openConflicts(q) > 1 ? "s" : ""}</Pill>}
                      {q.missing_fields.length > 0 && <Pill tone="warning">{q.missing_fields.length} missing</Pill>}
                      <span className="ml-auto">{formatAge(q.created_at)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {id ? <QuoteDetail id={id} /> : <Panel><EmptyState title="Select a quotation" description="Choose a reply from the queue to compare the source with the extracted values." /></Panel>}
      </div>
    </Page>
  );
}

function QuoteDetail({ id }: { id: string }) {
  const q = useSupplierQuote(id);
  if (q.isLoading) return <DetailSkeleton />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <QuoteView key={q.data.id + q.data.row_version} q={q.data} />;
}

function QuoteView({ q }: { q: SupplierQuotation }) {
  const { can } = useAuth();
  const write = can("procurement.write");
  const [tab, setTab] = useState(NEEDS_REVIEW.has(q.status) && write ? "review" : "values");
  const conf = q.confidence == null ? null : Number(q.confidence);
  const lc = q.landed_components ?? {};
  const fieldRow = (label: string, key: string, value: React.ReactNode): [React.ReactNode, React.ReactNode] => [
    label,
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", q.missing_fields.includes(key) && "text-warning")}>
      {value}
      {q.field_sources[key] && <span className="text-support text-subtle-foreground">({q.field_sources[key]})</span>}
    </span>,
  ];
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-4">
      <div className="flex flex-wrap items-start gap-3 rounded-lg border bg-card shadow-panel px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-section">{q.id} <span className="font-normal text-muted-foreground">from {q.supplier_name ?? q.supplier_id ?? "unknown supplier"}</span></h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8125rem] text-muted-foreground">
            <StatusBadge status={q.status} />
            <span>RFQ <RecordLink id={q.rfq_id} /></span>
            <span>Source {q.source_type.toUpperCase()}</span>
            {conf != null && <ConfidenceIndicator value={conf} />}
            {q.reviewed_by && <span>Reviewed by {agentName(q.reviewed_by)}</span>}
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          {q.source_artifact_id && <Button variant="outline" size="sm" asChild><a href={`/api/v1/artifacts/${q.source_artifact_id}`} download><FileDown aria-hidden /> Source file</a></Button>}
          {write && NEEDS_REVIEW.has(q.status) && <Button size="sm" onClick={() => setTab("review")}><PencilLine aria-hidden /> Review</Button>}
        </div>
      </div>
      {conf != null && conf < LOW_CONFIDENCE && <InlineWarning>Extraction confidence is {formatPercent(conf * 100, 0)}, below 70 %. Check every value against the source before accepting.</InlineWarning>}
      {q.status === "parse_failed" && <InlineWarning tone="danger">The procurement assistant could not read this reply ({q.missing_fields.join(", ") || "unreadable"}). Enter the values from the source by hand.</InlineWarning>}
      {q.status === "superseded" && <InlineWarning tone="info">A newer reply from this supplier replaced this quotation. It is kept for the audit trail.</InlineWarning>}
      <DataGaps missing={q.missing_fields} conflicts={q.conflicts.filter((c) => !isGuardReason(c))} note="The comparison only uses quotations accepted for comparison." />
      <SqGuardReview q={q} canWrite={write} />

      <div className="grid gap-4 2xl:grid-cols-2">
        <Panel title="Source" description={q.source_message ? `From ${q.source_message.from}` : undefined}>
          {q.source_message ? (
            <div className="grid gap-2">
              <div className="text-[0.8125rem]"><span className="text-muted-foreground">Subject: </span><span className="font-medium">{q.source_message.subject}</span> <RecordLink id={q.source_message.id} /></div>
              <UntrustedText text={q.source_message.body_text} maxHeight="32rem" />
            </div>
          ) : <p className="text-[0.8125rem] text-muted-foreground">No source message linked{q.source_artifact_id ? "; download the source file above." : "."}</p>}
        </Panel>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="values">Extracted values</TabsTrigger>
            <TabsTrigger value="landed">Landed cost</TabsTrigger>
            {write && <TabsTrigger value="review">Review</TabsTrigger>}
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="values" className="grid gap-4">
            <Panel>
              <KeyValueList columns={2} items={[
                fieldRow("Item", "item_id", q.item_id ?? "—"),
                fieldRow("Quantity", "qty", formatQty(q.qty, q.uom)),
                fieldRow("Unit price", "unit_price", <span className="tabular">{formatUnitPrice(q.unit_price)}</span>),
                fieldRow("Freight", "freight", <span className="tabular">{formatInr(q.freight)}</span>),
                fieldRow("Other charges", "other_charges", <span className="tabular">{formatInr(q.other_charges)}</span>),
                fieldRow("Tax", "tax_amount", <span className="tabular">{formatInr(q.tax_amount)}{q.tax_pct ? ` (${formatPercent(q.tax_pct, 0)})` : ""}</span>),
                fieldRow("Quoted total", "total", <span className="tabular font-medium">{formatInr(q.total)}</span>),
                fieldRow("Lead time", "lead_time_days", q.lead_time_days == null ? "—" : `${q.lead_time_days} days`),
                fieldRow("Payment terms", "payment_terms", q.payment_terms ?? "—"),
                fieldRow("Credit days", "credit_days", q.credit_days == null ? "—" : `${q.credit_days} days${q.advance_pct ? ` · ${formatPercent(q.advance_pct, 0)} advance` : ""}`),
                fieldRow("Valid until", "valid_until", formatDate(q.valid_until)),
                fieldRow("Spec match", "spec_match", q.spec_match ?? "—"),
              ]} />
              {q.spec_deviation && <div className="mt-3"><div className="text-label text-muted-foreground">Specification deviation</div><UntrustedText text={q.spec_deviation} label={null} maxHeight="8rem" /></div>}
            </Panel>
            <EvidencePanel fieldSources={q.field_sources} />
          </TabsContent>
          <TabsContent value="landed">
            <Panel title="Landed unit cost" description="Calculated by the server. GST that can be recovered is excluded.">
              <div className="text-kpi">{q.landed_unit_cost ? formatUnitPrice(q.landed_unit_cost) : "Not available"}</div>
              {lc.formula && <p className="mt-1 font-mono text-support text-subtle-foreground">{String(lc.formula)}</p>}
              <KeyValueList className="mt-4" columns={2} items={[
                ["Goods", <span className="tabular">{formatInr(lc.goods as string | undefined)}</span>],
                ["Freight", <span className="tabular">{formatInr(lc.freight as string | undefined)}</span>],
                ["Other charges", <span className="tabular">{formatInr(lc.other_charges as string | undefined)}</span>],
                ["GST excluded (recoverable)", <span className="tabular">{formatInr(lc.gst_excluded_recoverable as string | undefined)}</span>],
              ]} />
              {!q.landed_unit_cost && <InlineWarning className="mt-3">Landed cost needs unit price and quantity. Until both are known the quotation stays out of the comparison.</InlineWarning>}
            </Panel>
          </TabsContent>
          {write && (
            <TabsContent value="review">
              <Panel title="Correct the extracted values" description="Only fields you change are sent. The server re-checks footing and landed cost and sets the status. A correction never clears an SQ-0 review reason: resolve those with the supplier's evidence under 'Review reasons (SQ-0)'.">
                <SqReviewForm q={q} onDone={() => setTab("values")} />
              </Panel>
            </TabsContent>
          )}
          <TabsContent value="history"><Panel><EntityHistory entityIds={[q.id, q.rfq_id]} /></Panel></TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
