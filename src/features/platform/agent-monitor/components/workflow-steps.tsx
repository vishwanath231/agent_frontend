import type { Workflow } from "@/api/types";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { ProcessingIndicator } from "@/components/feedback/processing-indicator";
import { formatDateTimeShort } from "@/utils/date";

/** Workflow (WF-xx) step log as a compact swimlane: step, outcome and time. Status comes from the engine. */
export function WorkflowSteps({ workflow }: { workflow: Workflow | null | undefined }) {
  if (!workflow) return <p className="text-[0.8125rem] text-muted-foreground">No workflow has started for this record yet.</p>;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3 text-[0.8125rem]">
        <RecordLink id={workflow.id} type="workflow" />
        <span className="rounded bg-surface-secondary px-1.5 font-mono text-[0.6875rem] text-subtle-foreground">{workflow.definition}</span>
        <ProcessingIndicator status={workflow.status} step={workflow.current_step ? humanize(workflow.current_step) : null} since={workflow.updated_at} />
        {workflow.wait_kind && <span className="text-support text-muted-foreground">Waiting on {humanize(workflow.wait_kind)}{workflow.wait_key ? ` (${workflow.wait_key})` : ""}</span>}
      </div>
      {workflow.steps.length > 0 && (
        <ol className="grid gap-0 border-l border-hairline pl-4">
          {workflow.steps.map((s, i) => (
            <li key={`${s.step}-${i}`} className="relative py-1.5 text-[0.8125rem]">
              <span aria-hidden className="absolute top-3 -left-[1.3125rem] size-2 rounded-full border-2 border-card bg-primary" />
              <div className="flex flex-wrap items-center gap-x-3">
                <span className="font-medium">{humanize(s.step)}</span>
                {s.outcome && <StatusBadge status={s.outcome} />}
                <span className="ml-auto text-support text-muted-foreground tabular">{formatDateTimeShort(s.at)}</span>
              </div>
              {typeof s.detail === "string" && <p className="text-support text-muted-foreground">{s.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
