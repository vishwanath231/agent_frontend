import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatDateTimeShort } from "@/utils/date";

export interface TimelineItem {
  id: string | number;
  at: string | null | undefined;
  actor: ReactNode;
  actorType?: "agent" | "human" | "customer" | "supplier" | "system" | "execution" | "peer" | string;
  title: ReactNode;
  detail?: ReactNode;
  status?: ReactNode;
  reference?: ReactNode;
}

const DOT: Record<string, string> = {
  agent: "bg-primary",
  peer: "bg-chart-3",
  human: "bg-success",
  customer: "bg-brand-accent",
  supplier: "bg-brand-accent",
  execution: "bg-warning",
  system: "bg-neutral",
};

/** Compact vertical timeline (UI-SA-09): actor, action, time (IST), status and references. */
export function Timeline({ items, empty = "No activity recorded yet." }: { items: TimelineItem[]; empty?: string }) {
  if (!items.length) return <p className="py-6 text-center text-[0.8125rem] text-muted-foreground">{empty}</p>;
  return (
    <ol className="relative grid gap-0">
      {items.map((it, i) => (
        <li key={it.id} className="relative grid grid-cols-[5.75rem_1rem_1fr] gap-x-3 pb-4 last:pb-0">
          <time className="pt-px text-right text-[0.75rem] tabular text-muted-foreground" dateTime={it.at ?? undefined}>
            {formatDateTimeShort(it.at)}
          </time>
          <div className="relative flex justify-center">
            {i < items.length - 1 && <span aria-hidden className="absolute top-3 bottom-[-1rem] w-px bg-hairline" />}
            <span aria-hidden className={cn("mt-1 size-2.5 rounded-full ring-4 ring-card", DOT[it.actorType ?? "system"] ?? "bg-neutral")} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[0.8125rem] font-medium">{it.title}</span>
              {it.status}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-support text-muted-foreground">
              <span>{it.actor}</span>
              {it.reference && <span className="inline-flex items-center gap-1">· {it.reference}</span>}
            </div>
            {it.detail && <div className="mt-1 text-[0.75rem] text-subtle-foreground">{it.detail}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
