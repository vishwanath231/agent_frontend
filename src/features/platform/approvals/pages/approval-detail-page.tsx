import { Link, useParams } from "react-router-dom";
import { Download, ExternalLink, RotateCw } from "lucide-react";
import type { ApprovalDetail } from "@/api/types";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, Pill, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { HashDisplay } from "@/components/shared/hash-display";
import { ValueView } from "@/components/shared/value-view";
import { InlineWarning } from "@/components/shared/data-gaps";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useAuth } from "@/features/auth";
import { EntityHistory } from "@/features/platform/audit/components/entity-history";
import { PoApprovalPanel } from "@/features/procurement/purchase-orders/components/po-approval-panel";
import { formatInr } from "@/utils/currency";
import { formatDateTime, formatAge } from "@/utils/date";
import { useApproval, useApprovalSnapshot } from "../api/approval-queries";
import { DecisionBar } from "../components/decision-bar";
import { DeferredSend } from "../components/deferred-send";
import { SlaBadge } from "@/components/shared/sla-badge";
import { SECTIONS, SectionBody } from "../components/package-sections";
import { agentName } from "@/lib/agents";

/** UI-PL-03 Approval detail: the ten-section package (P-04 §4), artifact preview, hash check and decision bar. */
export function ApprovalDetailPage() {
  const { id = "" } = useParams();
  const q = useApproval(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  return <ApprovalView a={q.data} fetching={q.isFetching} refetch={() => void q.refetch()} />;
}

function artifactHref(a: ApprovalDetail) {
  switch (a.artifact_type) {
    case "quotation": return `/sales/quotations/${a.artifact_id}`;
    case "rfq": return `/procurement/rfqs/${a.artifact_id}`;
    case "comparison": return `/procurement/comparisons/${a.artifact_id}`;
    case "purchase_order": return `/procurement/purchase-orders/${a.artifact_id}`;
    case "followup": return `/sales/followups/${a.artifact_id}`;
    case "supplier_followup": return `/procurement/supplier-followups/${a.artifact_id}`;
    default: return null;
  }
}

function ApprovalView({ a, fetching, refetch }: { a: ApprovalDetail; fetching: boolean; refetch: () => void }) {
  const { can } = useAuth();
  const snapshot = useApprovalSnapshot(a.id, a.snapshot_id != null);
  const art = (a.package["2_artifact"] ?? {}) as Record<string, unknown>;
  const pdfId = typeof art.pdf_artifact_id === "string" ? art.pdf_artifact_id : null;
  const href = artifactHref(a);
  const keys = [...SECTIONS.map(([k]) => k), ...Object.keys(a.package).filter((k) => !SECTIONS.some(([s]) => s === k))];
  const summary = (a.package["1_request"] as { summary?: string } | undefined)?.summary;

  return (
    <Page>
      <PageHeader
        title={a.id}
        screenId="UI-PL-03"
        description={summary ?? `${a.action} for ${a.artifact_id} v${a.artifact_version}`}
        meta={
          <>
            <StatusBadge status={a.status} />
            <span className="rounded bg-surface-secondary px-1.5 font-mono text-[0.6875rem] text-subtle-foreground">{a.action}</span>
            {a.band && <Pill tone="brand">Band {a.band}</Pill>}
            {a.amount && <span className="font-medium tabular text-foreground">{formatInr(a.amount)}</span>}
            <span>Requested {formatAge(a.created_at)} by {agentName(a.requested_by)}{a.requested_for_user ? ` for ${a.requested_for_user}` : ""}</span>
            {a.sla && <SlaBadge sla={a.sla} showSegment />}
            {a.expires_at && a.status === "pending" && <span>Expires {formatDateTime(a.expires_at)}</span>}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={refetch} disabled={fetching} aria-label="Refresh and re-check the artifact"><RotateCw aria-hidden className={fetching ? "animate-spin" : undefined} /></Button>
            {href && <Button variant="outline" asChild><Link to={href}><ExternalLink aria-hidden /> Open {humanize(a.artifact_type)}</Link></Button>}
          </>
        }
      />

      {a.status === "pending" && a.sla?.state === "overdue" && (
        <InlineWarning tone="danger" className="mb-4">
          This approval passed its SLA ({a.sla.due_at ? formatDateTime(a.sla.due_at) : "—"}). The approvers and the supervisor were notified{a.sla.basis === "elapsed" ? "; the clock counts elapsed time because no working-hours calendar is configured" : ""}.
        </InlineWarning>
      )}
      {a.artifact_changed && (
        <InlineWarning tone="danger" className="mb-4">
          Stale version: {a.artifact_id} changed after this approval was requested (approval hash {a.artifact_hash.slice(0, 12)}…, current {a.current_artifact_hash?.slice(0, 12) ?? "unknown"}…). This approval can no longer be decided.
        </InlineWarning>
      )}
      <DeferredSend a={a} />
      {a.status !== "pending" && a.execution_status && a.execution_status !== "deferred" && (
        <InlineWarning tone={a.execution_status === "sent" ? "info" : "warning"} className="mb-4">Execution status: {humanize(a.execution_status)}</InlineWarning>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel flush title="Approval package" description="Ten sections in P-04 order. All figures from the backend.">
            <Accordion type="multiple" defaultValue={keys} className="divide-y divide-hairline">
              {keys.map((k) => {
                const title = SECTIONS.find(([s]) => s === k)?.[1] ?? humanize(k);
                const n = k.split("_")[0];
                return (
                  <AccordionItem key={k} value={k} className="border-0 px-4">
                    <AccordionTrigger className="py-3 text-[0.8125rem] hover:no-underline">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-5 place-items-center rounded bg-surface-secondary text-[0.6875rem] font-semibold text-subtle-foreground tabular">{/^\d+$/.test(n) ? n : "•"}</span>
                        {title}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4">
                      <SectionBody k={k} value={a.package[k]} approval={a} />
                      {k === "3_amounts" && !can("sales.cost_view") && ["AP-QUO-SEND", "AP-DISC", "AP-DEL-COMMIT"].includes(a.action) && (
                        <p className="mt-2 text-support text-muted-foreground">Cost and margin are removed by the server for your role.</p>
                      )}
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </Panel>
          <DecisionBar a={a} />
        </div>

        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          {a.artifact_type === "purchase_order" && <PoApprovalPanel poId={a.artifact_id} approval={a} />}
          <Panel title="Version check">
            <KeyValueList
              items={[
                ["Artifact", <span key="a" className="flex items-center gap-1.5"><RecordLink id={a.artifact_id} type={a.artifact_type} /> v{a.artifact_version}</span>],
                ["Approval hash", <HashDisplay key="h" hash={a.artifact_hash} />],
                ["Current hash", a.current_artifact_hash ? <HashDisplay key="c" hash={a.current_artifact_hash} /> : "—"],
                ["Matches", a.artifact_changed === false ? <Pill key="m" tone="success">Unchanged</Pill> : a.artifact_changed ? <Pill key="m" tone="danger">Changed</Pill> : <Pill key="m" tone="warning">Unknown</Pill>],
                ["Approver role", a.current_stage_roles.join(" or ") || "—"],
                ["Stages", a.required_roles.map((r) => r.join(" / ")).join(" → ")],
                ["Workflow", <RecordLink key="w" id={a.workflow_id} type="workflow" />],
                ...Object.entries(a.related).map(([k, v]) => [humanize(k), <RecordLink key={k} id={v} />] as [string, React.ReactNode]),
              ]}
            />
            {pdfId && (
              <Button variant="outline" size="sm" className="mt-3" asChild>
                <a href={`/api/v1/artifacts/${pdfId}`} download><Download aria-hidden /> Download PDF of this version</a>
              </Button>
            )}
          </Panel>
          {a.decisions.length > 0 && (
            <Panel title="Decisions">
              <ol className="grid gap-2 text-[0.8125rem]">
                {a.decisions.map((d, i) => (
                  <li key={i} className="grid gap-0.5">
                    <span className="flex items-center gap-2"><StatusBadge status={d.decision} /><span className="font-medium">{agentName(d.by)}</span>{d.on_behalf_of && <span className="text-muted-foreground">for {d.on_behalf_of}</span>}<span className="ml-auto text-support text-muted-foreground">{formatDateTime(d.at)}</span></span>
                    {d.reason && <span className="text-subtle-foreground">“{d.reason}”</span>}
                  </li>
                ))}
              </ol>
            </Panel>
          )}
          <Panel title="Immutable snapshot" description={snapshot.data ? `Stored ${formatDateTime(snapshot.data.created_at)}${snapshot.data.masked ? " · internal cost basis hidden for your role" : ""}` : "Content the approval was requested for"}>
            {a.snapshot_id == null ? <p className="text-[0.8125rem] text-muted-foreground">No snapshot recorded.</p> : snapshot.isLoading ? <DetailSkeleton /> : snapshot.error ? <ErrorState error={snapshot.error} compact /> : (
              <div className="scrollbar-thin max-h-[26.25rem] overflow-y-auto"><ValueView value={snapshot.data?.payload} /></div>
            )}
          </Panel>
          <Panel title="Activity"><EntityHistory entityIds={[a.id, a.artifact_id]} /></Panel>
        </div>
      </div>
    </Page>
  );
}
