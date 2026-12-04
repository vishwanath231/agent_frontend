import { ChevronDown, Lock } from "lucide-react";
import type { Quotation } from "@/api/types";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { RecordLink } from "@/components/shared/record-link";
import { formatInr, formatUnitPrice } from "@/utils/currency";
import { formatNumber } from "@/utils/quantity";

/**
 * Internal cost sheet and margin (OQ-29). Rendered only when the server includes `internal`, which it does for
 * sales_head, finance and management; the caller also checks the sales.cost_view permission.
 */
export function InternalCostDrawer({ q }: { q: Quotation }) {
  const internal = q.internal;
  if (!internal) return null;
  const lines = Object.entries(internal.lines ?? {});
  return (
    <Collapsible defaultOpen className="rounded-lg border bg-card shadow-panel">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-4 py-3 text-left">
        <Lock aria-hidden className="size-4 text-subtle-foreground" />
        <span className="text-panel">Internal: cost and margin</span>
        <span className="text-support text-muted-foreground">Visible to Sales Head, Finance and Management only. Never sent to the customer.</span>
        <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t">
        <div className="grid gap-4 p-4">
          <dl className="grid grid-cols-2 gap-4 text-[0.8125rem] md:grid-cols-4">
            <div><dt className="text-muted-foreground">Cost total</dt><dd className="text-[1.125rem] font-semibold tabular">{formatInr(internal.cost_total)}</dd></div>
            <div><dt className="text-muted-foreground">Margin</dt><dd className="text-[1.125rem] font-semibold tabular">{internal.margin_pct != null ? `${internal.margin_pct}%` : "—"}</dd></div>
            <div><dt className="text-muted-foreground">Material risk</dt><dd>{internal.material_risk?.length ? `${internal.material_risk.length} item(s)` : "None reported"}</dd></div>
            <div><dt className="text-muted-foreground">Peer sources</dt><dd className="flex flex-wrap gap-1">{(internal.peer_sources ?? []).map((p, i) => <span key={i} className="inline-flex items-center gap-1">{p.kind} L{p.line}<SimulatedBadge mode={p.data_mode} /></span>)}</dd></div>
          </dl>
          {lines.map(([lineNo, l]) => (
            <div key={lineNo}>
              <div className="mb-1.5 flex flex-wrap items-center gap-3 text-[0.8125rem]">
                <span className="font-medium">Line {lineNo}</span>
                <span className="text-muted-foreground">Unit cost {formatUnitPrice(l.unit_cost)}</span>
                <span className="text-muted-foreground">Suggested {formatUnitPrice(l.suggested_price)}</span>
                <span className="text-muted-foreground">Margin {l.margin_pct != null ? `${l.margin_pct}%` : "—"}</span>
                {l.cost_sheet_id && <span className="text-muted-foreground">Cost sheet <RecordLink id={l.cost_sheet_id} /></span>}
              </div>
              {!!l.cost_lines?.length && (
                <div className="overflow-x-auto rounded-md border border-hairline">
                  <Table>
                    <TableHeader><TableRow><TableHead>Component</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Rate</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Rate source</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {l.cost_lines.map((c, i) => (
                        <TableRow key={i}>
                          <TableCell>{c.component}</TableCell>
                          <TableCell className="text-right tabular">{formatNumber(c.qty)}</TableCell>
                          <TableCell className="text-right tabular">{formatUnitPrice(c.rate)}</TableCell>
                          <TableCell className="text-right tabular">{formatInr(c.amount)}</TableCell>
                          <TableCell className="text-muted-foreground">{c.rate_source ?? "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
