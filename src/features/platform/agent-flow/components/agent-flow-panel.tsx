import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Bone } from "@/components/feedback/skeletons";
import { ErrorState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { useFlowCatalog } from "../api/flow-queries";
import { buildAgentFlow } from "../lib/build-graphs";
import type { GNode } from "../lib/graph";
import { DetailsPanel } from "./details-panel";
import { FlowLegend } from "./flow-legend";
import { LazyFlowCanvas } from "./lazy-canvas";

/** Flow tab of the agent monitor: the agent's diagram (business view) with a link to the full Agent Flow page. Loaded
 * lazily when the tab opens. */
export default function AgentFlowPanel({ agentId }: { agentId: string }) {
  const cat = useFlowCatalog();
  const [selected, setSelected] = useState<GNode | null>(null);
  const graph = useMemo(() => (cat.data ? buildAgentFlow(cat.data, agentId, "business") : null), [cat.data, agentId]);
  const stub = cat.data?.agents.find((a) => a.id === agentId)?.stub;
  if (cat.isLoading) return <Bone className="h-[26rem] w-full rounded-lg" />;
  if (cat.error || !cat.data || !graph) return <ErrorState error={cat.error} onRetry={() => void cat.refetch()} compact />;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {stub ? "A restricted interface: which workflow steps ask it for data, and what it answers." : "Triggers, workflow steps, decisions, approvals and outputs of this assistant, as implemented."}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link to={stub ? "/platform/agent-flow?view=cross" : `/platform/agent-flow?view=agent&agent=${agentId}`}><ExternalLink aria-hidden /> Open in Agent Flow</Link>
        </Button>
      </div>
      <LazyFlowCanvas graph={graph} label={`Flow of ${agentId}`} selectedId={selected?.id} onSelect={setSelected} height="26rem" fitKey={agentId} />
      <FlowLegend graph={graph} />
      <DetailsPanel cat={cat.data} node={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
