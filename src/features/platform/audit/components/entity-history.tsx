import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AuditEntry } from "@/api/types";
import { Timeline, type TimelineItem } from "@/components/shared/timeline";
import { RecordLink } from "@/components/shared/record-link";
import { FeedSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { humanize } from "@/components/shared/status-badge";
import { useEntityHistory } from "../api/audit-queries";
import { agentName } from "@/lib/agents";
import { useAuth } from "@/features/auth";
import { cn } from "@/lib/utils";

const LANES = [
  { id: "human", label: "Humans" },
  { id: "agent", label: "Agent" },
  { id: "peer", label: "Other systems" },
  { id: "execution", label: "Execution" },
  { id: "system", label: "System" },
] as const;

const REF_KEYS = ["approval_id", "task_id", "message_id", "quotation_id", "rfq_id", "po_id", "workflow_id", "execution_id", "supplier_quotation_id"];

export function actorKind(e: Pick<AuditEntry, "actor" | "actor_type">): TimelineItem["actorType"] {
  if (e.actor_type === "user") return "human";
  if (e.actor_type === "agent") return /AG-0[358]/.test(e.actor) ? "peer" : "agent";
  if (/exec/i.test(e.actor)) return "execution";
  return "system";
}

export function auditToTimeline(rows: AuditEntry[]): TimelineItem[] {
  return rows.map((e) => {
    const d = e.details ?? {};
    const refs = REF_KEYS.filter((k) => typeof d[k] === "string").map((k) => d[k] as string);
    const summary = Object.entries(d)
      .filter(([k, v]) => !REF_KEYS.includes(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean"))
      .slice(0, 4)
      .map(([k, v]) => `${humanize(k)}: ${String(v)}`)
      .join(" · ");
    return {
      id: e.id,
      at: e.ts,
      actor: agentName(e.actor),
      actorType: actorKind(e),
      title: humanize(e.action.replace(/\./g, " ")),
      detail: summary || undefined,
      reference: refs.length ? (
        <span className="flex flex-wrap gap-x-2">
          {refs.map((r) => (
            <RecordLink key={r} id={r} />
          ))}
        </span>
      ) : undefined,
    };
  });
}

/**
 * Immutable activity timeline for one entity from the audit hash chain (UI-SA-09 / P-05 §8). With `filterable`, actor
 * swimlane filters and trace links (agents.read) are shown: the former Activity screen's tools, now on each record.
 */
export function EntityHistory({ entityIds, newestFirst = true, filterable = false }: { entityIds: (string | null | undefined)[]; newestFirst?: boolean; filterable?: boolean }) {
  const { can } = useAuth();
  const [lanes, setLanes] = useState<string[]>(LANES.map((l) => l.id));
  const ids = entityIds.filter(Boolean) as string[];
  const q0 = useEntityHistory(ids[0]);
  const q1 = useEntityHistory(ids[1]);
  const q2 = useEntityHistory(ids[2]);
  const q3 = useEntityHistory(ids[3]);
  const qs = [q0, q1, q2, q3].slice(0, ids.length);
  const items = useMemo(() => {
    const all = qs.flatMap((q) => q.data?.items ?? []);
    const uniq = [...new Map(all.map((e) => [e.id, e])).values()].sort((a, b) => a.id - b.id).filter((e) => lanes.includes(actorKind(e) ?? "system"));
    return auditToTimeline(newestFirst ? uniq.reverse() : uniq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q0.data, q1.data, q2.data, q3.data, newestFirst, lanes]);
  const traces = useMemo(
    () => [...new Set(qs.flatMap((q) => q.data?.items ?? []).map((e) => e.trace_id).filter(Boolean))] as string[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q0.data, q1.data, q2.data, q3.data],
  );
  if (qs.some((q) => q.isLoading)) return <FeedSkeleton rows={4} />;
  const err = qs.find((q) => q.error);
  if (err && !items.length) return <ErrorState error={err.error} onRetry={() => qs.forEach((q) => void q.refetch())} compact />;
  if (!filterable) return <Timeline items={items} />;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by actor">
        {LANES.map((l) => {
          const on = lanes.includes(l.id);
          return (
            <button key={l.id} type="button" aria-pressed={on} onClick={() => setLanes((s) => (on ? s.filter((x) => x !== l.id) : [...s, l.id]))}
              className={cn("rounded-md border border-hairline px-2 py-1 text-[0.75rem] font-medium", on ? "border-primary/30 bg-primary-subtle text-primary" : "text-muted-foreground hover:bg-surface-hover")}>
              {l.label}
            </button>
          );
        })}
      </div>
      <Timeline items={items} empty="No recorded activity for this record and filter." />
      {can("agents.read") && traces.length > 0 && (
        <p className="text-support text-muted-foreground">
          Traces: {traces.map((t) => <Link key={t} className="mr-2 text-primary hover:underline" to={`/platform/agents/traces/${t}`}>{t.slice(0, 12)}…</Link>)}
        </p>
      )}
    </div>
  );
}
