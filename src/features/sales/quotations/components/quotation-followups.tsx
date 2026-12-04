import type { Followup } from "@/api/types";
import { Panel } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDate, isPastDate, todayIst } from "@/utils/date";
import { cn } from "@/lib/utils";
import { useFollowups } from "../../api/sales-queries";
import { FUP_OPEN, FollowupEditor } from "./followup-editor";

const KEYS = ["fup"] as const;

export const followupsOf = (all: Followup[] | undefined, quotationId: string) =>
  (all ?? []).filter((f) => f.quotation_id === quotationId).sort((a, b) => a.due_date.localeCompare(b.due_date));

/**
 * UI-SA-08 inside the quotation (Stage 3): the T+3 / T+7 follow-ups of this quotation, oldest due first. `?fup=` selects
 * one, so notification and approval links open the exact draft.
 */
export function QuotationFollowups({ quotationId }: { quotationId: string }) {
  const q = useFollowups();
  const [u, setU] = useUrlState(KEYS);
  const items = followupsOf(q.data?.items, quotationId);
  const selected = items.find((f) => f.id === u.fup) ?? items.find((f) => FUP_OPEN.includes(f.status)) ?? items[0];
  if (q.isLoading) return <Panel><FeedSkeleton rows={3} /></Panel>;
  if (q.error) return <Panel><ErrorState compact error={q.error} onRetry={() => void q.refetch()} /></Panel>;
  if (!items.length) {
    return (
      <Panel>
        <EmptyState title="No follow-ups for this quotation" description="The sales assistant drafts follow-ups three and seven days after a quotation is sent." />
      </Panel>
    );
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
      <Panel flush title="Follow-ups" description="Due date order">
        <ul className="divide-y divide-hairline" role="listbox" aria-label="Follow-up drafts">
          {items.map((f) => {
            const on = selected?.id === f.id;
            const due = FUP_OPEN.includes(f.status) && (isPastDate(f.due_date) || f.due_date === todayIst());
            return (
              <li key={f.id} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => setU({ fup: f.id })}
                  className={cn("grid w-full gap-0.5 px-4 py-3 text-left text-[0.8125rem] hover:bg-surface-hover", on && "bg-accent font-medium shadow-[inset_2px_0_0_0_var(--primary)]")}
                >
                  <span className="flex items-center gap-2"><span className="font-medium">{humanize(f.kind)}</span><StatusBadge status={f.status} className="ml-auto" /></span>
                  <span className="text-subtle-foreground tabular">{f.id} · v{f.quotation_version}</span>
                  <span className={cn("text-support tabular", due ? "text-warning" : "text-muted-foreground")}>Due {formatDate(f.due_date)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
      {selected && <FollowupEditor key={`${selected.id}:${selected.row_version}`} f={selected} readOnly={!FUP_OPEN.includes(selected.status)} />}
    </div>
  );
}
