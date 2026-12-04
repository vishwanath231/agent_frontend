import type { ReactNode } from "react";
import type { PeerEnvelope } from "@/api/types";
import { StatusBadge } from "@/components/shared/status-badge";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { RecordLink } from "@/components/shared/record-link";
import { cn } from "@/lib/utils";

const isEnvelope = (e: unknown): e is PeerEnvelope => !!e && typeof e === "object" && "status" in (e as object);

/** One peer result (P-02 envelope): status, summary, gaps and data mode. A missing result is shown as a gap. */
export function PeerCard({ title, peer, envelope, children, className }: { title: string; peer: string; envelope: unknown; children?: ReactNode; className?: string }) {
  const env = isEnvelope(envelope) ? envelope : null;
  return (
    <section className={cn("rounded-lg border bg-card shadow-panel p-3.5", className)} aria-label={`${title} from ${peer}`}>
      <header className="mb-2 flex items-center gap-2">
        <h4 className="text-[0.8125rem] font-semibold">{title}</h4>
        <span className="text-support text-muted-foreground">{peer}</span>
        <span className="ml-auto flex items-center gap-1.5">
          {env && <SimulatedBadge mode={env.data_mode} />}
          {env ? <StatusBadge status={env.status} /> : <StatusBadge status="pending" label="No result yet" />}
        </span>
      </header>
      {!env ? (
        <p className="text-[0.8125rem] text-muted-foreground">No response from {peer} yet. The quote pack treats this as a gap, not a number.</p>
      ) : (
        <>
          {env.summary && <p className="text-[0.8125rem] text-subtle-foreground">{env.summary}</p>}
          {children}
          {!!env.missing_fields?.length && (
            <p className="mt-2 text-support text-warning">Missing: {env.missing_fields.join(", ")}</p>
          )}
          {env.task_id && (
            <p className="mt-2 text-support text-muted-foreground">
              Task <RecordLink id={env.task_id} />
            </p>
          )}
        </>
      )}
    </section>
  );
}
