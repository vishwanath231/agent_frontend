import { Link, useParams } from "react-router-dom";
import { Network, Workflow as WorkflowIcon } from "lucide-react";
import { Page } from "@/components/layout/page";
import { PageHeader } from "@/components/shared/page-header";
import { Panel, KeyValueList } from "@/components/shared/section";
import { StatusBadge, humanize } from "@/components/shared/status-badge";
import { RecordLink } from "@/components/shared/record-link";
import { JsonView } from "@/components/shared/json-view";
import { DetailSkeleton } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/utils/date";
import { useWorkflow } from "../api/agent-queries";
import { WorkflowSteps } from "../components/workflow-steps";

/** UI-PL-04 workflow detail: step log, current wait and state. */
export function WorkflowDetailPage() {
  const { id = "" } = useParams();
  const q = useWorkflow(id);
  if (q.isLoading) return <Page><DetailSkeleton /></Page>;
  if (q.error || !q.data) return <Page><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Page>;
  const w = q.data;
  return (
    <Page>
      <PageHeader
        title={`${w.id} · ${w.definition}`}
        screenId="UI-PL-04"
        meta={<><StatusBadge status={w.status} />{w.current_step && <span>Step {humanize(w.current_step)}</span>}{w.wait_kind && <span>Waiting on {humanize(w.wait_kind)}</span>}</>}
        actions={<>
          <Button variant="outline" asChild><Link to={`/platform/agent-flow?view=execution&workflow=${w.id}`}><WorkflowIcon aria-hidden /> View flow</Link></Button>
          <Button variant="outline" asChild><Link to={`/platform/agents/traces/${w.trace_id}`}><Network aria-hidden /> Trace</Link></Button>
        </>}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Steps"><WorkflowSteps workflow={w} /></Panel>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Panel title="Workflow">
            <KeyValueList items={[["Definition", w.definition], ["Record", w.entity_id ? <span>{w.entity_type} <RecordLink id={w.entity_id} /></span> : "—"], ["Parent workflow", <RecordLink id={w.parent_workflow_id} />], ["Started", formatDateTime(w.created_at)], ["Updated", formatDateTime(w.updated_at)], ["Trace", <code className="break-all text-[0.6875rem]">{w.trace_id}</code>]]} />
          </Panel>
          {w.state && <Panel title="State"><JsonView value={w.state} /></Panel>}
        </div>
      </div>
    </Page>
  );
}
