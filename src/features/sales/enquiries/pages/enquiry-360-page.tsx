import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FileText, MoreHorizontal, Pencil, PlayCircle, RotateCw, ShieldAlert } from "lucide-react";
import type { EnquiryDetail, EnquiryLine } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill } from "@/components/shared/status-badge";
import { SlaBadge } from "@/components/shared/sla-badge";
import { ConfidenceIndicator, LOW_CONFIDENCE } from "@/components/shared/confidence-indicator";
import { DataGaps, InlineWarning } from "@/components/shared/data-gaps";
import { EvidencePanel } from "@/components/shared/evidence-panel";
import { RecordLink } from "@/components/shared/record-link";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { SubmitButton } from "@/components/feedback/submit-button";
import { ConfirmDialog } from "@/components/forms/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/features/auth";
import { WorkflowSteps } from "@/features/platform/agent-monitor/components/workflow-steps";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { formatDate, formatDateTime } from "@/utils/date";
import { formatUnitPrice, formatInr } from "@/utils/currency";
import { formatQty } from "@/utils/quantity";
import { cn } from "@/lib/utils";
import { usePatchEnquiry, useQuotePack, useReextract, useEnquiry } from "../../api/sales-queries";
import { AvailabilityPanel } from "../../components/availability-panel";
import { PeerCard } from "../../components/peer-card";
import { SourcePane } from "../components/source-pane";
import { EnquiryHeaderDialog, EnquiryLineDialog } from "../components/enquiry-edit-dialogs";

const lowConf = (v: string | number | null | undefined) => v != null && Number(v) < LOW_CONFIDENCE;

/** UI-SA-03 Enquiry / RFQ 360: source email left, extraction, lines, gaps and peer results right, workflow below. */
export function Enquiry360Page() {
  const { id = "" } = useParams();
  const q = useEnquiry(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <Enquiry360 e={q.data} refetching={q.isFetching} onRefresh={() => void q.refetch()} />;
}

function Enquiry360({ e, refetching, onRefresh }: { e: EnquiryDetail; refetching: boolean; onRefresh: () => void }) {
  const { can } = useAuth();
  const write = can("sales.write");
  const pack = useQuotePack(e.id);
  const reextract = useReextract(e.id);
  const patch = usePatchEnquiry(e.id);
  const [editHeader, setEditHeader] = useState(false);
  const [editLine, setEditLine] = useState<EnquiryLine | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const closed = ["won", "lost", "closed_not_enquiry"].includes(e.status);
  const suspected = e.extraction?.suspected_instructions ?? [];
  const highlights = [e.customer_text, e.contact_email, ...e.lines.map((l) => l.product_text)].filter(Boolean) as string[];
  const lines = onlyIssues ? e.lines.filter((l) => !l.item_id || !l.qty || !l.uom || lowConf(l.match_confidence)) : e.lines;

  return (
    <Page>
      <PageHeader
        title={e.id}
        screenId="UI-SA-03"
        description={e.customer?.name ?? e.customer_text ?? "Customer not matched"}
        meta={
          <>
            <StatusBadge status={e.status} />
            <ConfidenceIndicator value={e.confidence} />
            {e.repeat_flag && <Pill tone="brand">Repeat enquiry</Pill>}
            <span>Received {formatDateTime(e.created_at)}</span>
            {e.sla && <SlaBadge sla={e.sla} showSegment />}
            {e.quotation && (
              <span>
                Quotation <RecordLink id={e.quotation.id} /> v{e.quotation.version} · <StatusBadge status={e.quotation.status} />
              </span>
            )}
            {e.opportunity && <span>Opportunity <RecordLink id={e.opportunity.id} type="opportunity" /> · {e.opportunity.stage}</span>}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={onRefresh} disabled={refetching} aria-label="Refresh">
              <RotateCw aria-hidden className={refetching ? "animate-spin" : undefined} />
            </Button>
            {e.quotation && (
              <Button variant="outline" asChild>
                <Link to={`/sales/quotations/${e.quotation.id}`}><FileText aria-hidden /> Open quotation</Link>
              </Button>
            )}
            {write && !closed && (
              <>
                <SubmitButton pending={pack.isPending} pendingLabel="Starting" onClick={() => pack.mutate()}>
                  <PlayCircle aria-hidden /> {e.quotation ? "Rebuild quote pack" : "Prepare quote"}
                </SubmitButton>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal aria-hidden /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditHeader(true)}><Pencil aria-hidden /> Correct details</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => reextract.mutate()} disabled={reextract.isPending}><RotateCw aria-hidden /> Re-run extraction</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setConfirmClose(true)}>Mark as not an enquiry</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
          </>
        }
      />

      {suspected.length > 0 && (
        <div role="alert" className="mb-4 flex gap-2.5 rounded-md border border-danger/25 bg-danger-subtle px-4 py-3 text-[0.8125rem]">
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
          <div>
            <div className="font-medium text-danger">Possible instructions found in the email</div>
            <p className="text-foreground">The agent ignored these and treated them as data. Review before acting on this enquiry:</p>
            <ul className="mt-1 list-disc pl-5">{suspected.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]">
        {/* Sized to its content and kept in view while the taller right column scrolls, instead of stretching into an empty block. */}
        <Panel
          title="Original message"
          description="Untrusted customer content, shown as text"
          className="xl:sticky xl:top-[calc(var(--shell-top,3.5rem)+1rem)] xl:flex xl:max-h-[calc(100dvh-var(--shell-top,3.5rem)-2rem)] xl:flex-col xl:self-start"
          bodyClassName="scrollbar-thin xl:min-h-0 xl:overflow-y-auto"
        >
          <SourcePane message={e.source_message} highlights={highlights} />
        </Panel>

        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel
            title="Extracted details"
            actions={write && !closed ? <Button variant="ghost" size="sm" onClick={() => setEditHeader(true)}><Pencil aria-hidden /> Correct</Button> : undefined}
          >
            <KeyValueList
              columns={2}
              items={[
                ["Customer", e.customer ? <Link key="c" className="text-primary hover:underline" to={`/sales/customers/${e.customer.id}`}>{e.customer.name} ({e.customer.id})</Link> : <span key="c" className="text-warning">Not matched{e.customer_text ? `: “${e.customer_text}”` : ""}</span>],
                ["Match method", e.match_method ?? "—"],
                ["Contact", [e.contact_name, e.contact_email].filter(Boolean).join(" · ") || "—"],
                ["GSTIN (from email)", e.extraction?.gstin ?? "—"],
                ["Need by", formatDate(e.need_by)],
                ["Quote by", formatDate(e.quote_by)],
                ["Delivery place", e.delivery_place ?? "—"],
                ["Incoterms", e.incoterms ?? "—"],
                ["Credit status", e.customer ? (e.customer.credit_hold ? <Pill key="h" tone="danger">Credit hold{e.customer.credit_override_until ? ` · override until ${formatDate(e.customer.credit_override_until)}` : ""}</Pill> : <Pill key="h" tone="success">No hold</Pill>) : "—"],
                ["Extraction", [e.extraction?.provider, e.extraction?.model].filter(Boolean).join(" · ") || "—"],
              ]}
            />
            <DataGaps className="mt-4" missing={e.missing_fields} conflicts={e.conflicts} note="The quote pack cannot complete until these are resolved or accepted as gaps." />
          </Panel>

          <Panel
            title={`Lines (${e.lines.length})`}
            flush
            actions={
              <div className="flex items-center gap-2">
                <Switch id="only-issues" checked={onlyIssues} onCheckedChange={setOnlyIssues} />
                <Label htmlFor="only-issues" className="text-support font-normal text-subtle-foreground">Only gaps / low confidence</Label>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead className="bg-surface-secondary text-left text-[0.75rem] text-subtle-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">#</th>
                    <th scope="col" className="px-3 py-2 font-medium">Customer text</th>
                    <th scope="col" className="px-3 py-2 font-medium">Item</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium" title="Customer budget, informational only">Customer budget</th>
                    <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Edit</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {lines.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="px-3 py-2.5 text-muted-foreground tabular">{l.line_no}</td>
                      <td className="max-w-[16.25rem] px-3 py-2.5">
                        <div className="line-clamp-2">{l.product_text}</div>
                        {l.specifications && <div className="text-support text-muted-foreground">{l.specifications}</div>}
                        {!!l.drawing_refs.length && <div className="text-support text-muted-foreground">Drawings: {l.drawing_refs.join(", ")}</div>}
                      </td>
                      <td className={cn("px-3 py-2.5", lowConf(l.match_confidence) && "bg-warning-subtle/60")}>
                        {l.item_id ? <div className="font-medium">{l.item_id}</div> : <div className="font-medium text-warning">Not matched</div>}
                        <ConfidenceIndicator value={l.match_confidence} showBar={false} />
                      </td>
                      <td className={cn("px-3 py-2.5 text-right tabular", (!l.qty || !l.uom) && "text-warning")}>{l.qty ? formatQty(l.qty, l.uom) : "Missing"}</td>
                      <td className="px-3 py-2.5 text-right tabular text-muted-foreground">{l.target_price ? formatUnitPrice(l.target_price) : "—"}</td>
                      <td className="px-2 py-2">
                        {write && !closed && (
                          <Button variant="ghost" size="icon-sm" aria-label={`Correct line ${l.line_no}`} onClick={() => setEditLine(l)}>
                            <Pencil aria-hidden />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!lines.length && (
                    <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">{onlyIssues ? "No lines with gaps or low confidence." : "No lines extracted."}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="border-t px-4 py-2 text-support text-muted-foreground">Customer budget is what the customer mentioned. It is not our price.</p>
          </Panel>

          <Panel title="Checks from other teams, per line" description="Stock (inventory system), lead time (production planning), price (finance system) and material supply (procurement assistant)">
            <Tabs defaultValue={String(e.lines[0]?.line_no ?? 1)}>
              <TabsList className="mb-3">
                {e.lines.map((l) => <TabsTrigger key={l.id} value={String(l.line_no)}>Line {l.line_no}</TabsTrigger>)}
              </TabsList>
              {e.lines.map((l) => (
                <TabsContent key={l.id} value={String(l.line_no)} className="grid gap-3">
                  <AvailabilityPanel envelope={l.availability} supply={l.supply} lineLabel={`${l.item_id ?? "Line " + l.line_no}`} compact />
                  <div className="grid gap-3 lg:grid-cols-2">
                    <PeerCard title="Lead time" peer="Production planning" envelope={l.leadtime}>
                      {"data" in l.leadtime && l.leadtime.data?.earliest_finish && (
                        <p className="mt-1 text-[0.8125rem]">Earliest finish <span className="font-medium tabular">{formatDate(l.leadtime.data.earliest_finish)}</span></p>
                      )}
                      {"data" in l.leadtime && l.leadtime.data?.constraints?.map((c, i) => <p key={i} className="text-support text-muted-foreground">{c.type}: {c.detail}</p>)}
                    </PeerCard>
                    <PeerCard title="Price suggestion" peer="Finance system" envelope={l.pricing}>
                      {can("sales.cost_view") && "data" in l.pricing && l.pricing.data ? (
                        <p className="mt-1 text-[0.8125rem]">
                          Suggested <span className="font-medium tabular">{formatUnitPrice(l.pricing.data.suggested_price)}</span>
                          {l.pricing.data.cost_total && <> · cost {formatInr(l.pricing.data.cost_total)}</>}
                          {l.pricing.data.margin_pct && <> · margin {l.pricing.data.margin_pct}%</>}
                        </p>
                      ) : (
                        <p className="mt-1 text-support text-muted-foreground">Cost and margin are visible to Sales Head, Finance and Management.</p>
                      )}
                    </PeerCard>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
            {e.lines.some((l) => "data_mode" in l.availability && l.availability.data_mode === "simulated") && (
              <InlineWarning tone="info" className="mt-3">The inventory, production planning and finance systems are simulated in this environment. <SimulatedBadge mode="simulated" /></InlineWarning>
            )}
          </Panel>

          <Panel title="Evidence">
            <EvidencePanel sources={e.sources} />
          </Panel>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Quote-pack workflow" description="WF-01 steps reported by the workflow engine">
          <WorkflowSteps workflow={e.workflow} />
        </Panel>
        <Panel title="Activity" description="Agent tasks and human decisions (audit log)">
          <EntityHistory entityIds={[e.id, e.quotation?.id, e.opportunity?.id]} filterable />
        </Panel>
      </div>

      <EnquiryHeaderDialog enquiry={e} open={editHeader} onOpenChange={setEditHeader} />
      <EnquiryLineDialog enquiry={e} line={editLine} onOpenChange={(o) => !o && setEditLine(null)} />
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={`Mark ${e.id} as not an enquiry?`}
        description="The enquiry is closed and the change recorded in the audit log."
        confirmLabel="Mark as not an enquiry"
        destructive
        pending={patch.isPending}
        onConfirm={() => patch.mutateAsync({ body: { status: "closed_not_enquiry" }, rowVersion: e.row_version })}
      />
    </Page>
  );
}
